import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

export interface LoadedCustomModel {
  object: THREE.Group;
  name: string;
  format: 'FBX' | 'OBJ' | 'GLTF';
  meshCount: number;
  baseScale: number;
  baseOffset: THREE.Vector3;
  missingTextures: number;
  blobUrls: string[];
}

// 1x1 white PNG fallback so missing external texture paths never cause 404 HTML fetches
const FALLBACK_TEXTURE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

const MODEL_EXTS = ['.fbx', '.obj', '.glb', '.gltf'];

export function isSupportedModelFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return MODEL_EXTS.some((ext) => lower.endsWith(ext));
}

export function disposeObject3D(root: THREE.Object3D, blobUrls?: string[]) {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) disposeMaterial(m);
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
  if (blobUrls) {
    for (const url of blobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked object URLs
      }
    }
  }
}

function disposeMaterial(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map) std.map.dispose();
  if (std.normalMap) std.normalMap.dispose();
  if (std.roughnessMap) std.roughnessMap.dispose();
  if (std.metalnessMap) std.metalnessMap.dispose();
  if (std.bumpMap) std.bumpMap.dispose();
  if (std.emissiveMap) std.emissiveMap.dispose();
  mat.dispose();
}

function extractBaseName(rawPath: string): string {
  const cleaned = rawPath.split('?')[0].split('#')[0];
  const parts = cleaned.split(/[\\/]/);
  return (parts[parts.length - 1] || '').trim().toLowerCase();
}

function createScopedLoadingManager(companionFiles: File[]) {
  const fileUrlMap = new Map<string, string>();
  const blobUrls: string[] = [];
  let missingTextures = 0;

  for (const f of companionFiles) {
    const url = URL.createObjectURL(f);
    blobUrls.push(url);
    fileUrlMap.set(f.name.toLowerCase(), url);
  }

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((rawUrl) => {
    if (!rawUrl || rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) {
      return rawUrl;
    }
    const base = extractBaseName(rawUrl);
    const matched = fileUrlMap.get(base);
    if (matched) return matched;

    missingTextures += 1;
    return FALLBACK_TEXTURE_DATA_URL;
  });

  return {
    manager,
    blobUrls,
    getMissingTextures: () => missingTextures,
  };
}

function fixLoadedMaterial(mat: THREE.Material, hadMissingTextures: boolean): THREE.Material {
  // Ensure backfacing/flipped normals on community exports still render visibly
  mat.side = THREE.DoubleSide;

  const std = mat as THREE.MeshStandardMaterial;
  if (typeof std.opacity === 'number' && std.opacity === 0) {
    std.opacity = 1;
    std.transparent = false;
  }

  // Some FBX/OBJ exports set diffuse color to black when relying on external textures
  if (std.color && std.color.r < 0.03 && std.color.g < 0.03 && std.color.b < 0.03) {
    if (!std.map || hadMissingTextures) {
      std.color.setHex(0xcbd5e1);
    }
  }

  mat.needsUpdate = true;
  return mat;
}

function normalizeModel(
  raw: THREE.Object3D,
  name: string,
  format: LoadedCustomModel['format'],
  missingTextures: number,
  blobUrls: string[]
): LoadedCustomModel {
  const wrapper = new THREE.Group();
  let meshCount = 0;

  raw.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      meshCount += 1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (!mesh.material) {
        mesh.material = new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.42,
          metalness: 0.3,
          side: THREE.DoubleSide,
        });
      } else if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => fixLoadedMaterial(m, missingTextures > 0));
      } else {
        mesh.material = fixLoadedMaterial(mesh.material, missingTextures > 0);
      }
    }
  });

  if (meshCount === 0) {
    throw new Error('File berhasil dibaca, tetapi tidak berisi objek 3D (mesh kosong).');
  }

  // Compute bounding box & normalize to realistic truck footprint (~7.8m max length/width)
  raw.updateMatrixWorld(true);
  const box = new THREE.Box3();
  raw.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && (child as THREE.Mesh).geometry) {
      box.expandByObject(child);
    }
  });
  if (box.isEmpty()) {
    box.setFromObject(raw);
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeX = Number.isFinite(size.x) ? size.x : 0;
  const safeY = Number.isFinite(size.y) ? size.y : 0;
  const safeZ = Number.isFinite(size.z) ? size.z : 0;
  const maxHoriz = Math.max(safeX, safeZ, 0.001);
  const maxHeight = Math.max(safeY, 0.001);

  const rawScale = Math.min(7.8 / maxHoriz, 4.2 / maxHeight);
  const baseScale = Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1;

  const baseOffset = new THREE.Vector3(
    Number.isFinite(center.x) ? -center.x : 0,
    Number.isFinite(box.min.y) ? -box.min.y : 0,
    Number.isFinite(center.z) ? -center.z : 0
  );

  raw.position.copy(baseOffset);
  wrapper.add(raw);
  wrapper.scale.setScalar(baseScale);

  return {
    object: wrapper,
    name,
    format,
    meshCount,
    baseScale,
    baseOffset,
    missingTextures,
    blobUrls,
  };
}

function isZipMagic(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const bytes = new Uint8Array(buffer, 0, 4);
  return bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
}

function formatParseError(err: unknown, ext: string): Error {
  const rawMsg =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : '';
  const lower = rawMsg.toLowerCase();

  if (lower.includes('fileversion') || lower.includes('version not supported')) {
    return new Error(
      `Versi FBX terlalu lama untuk browser (${rawMsg}). Ekspor ulang dari Blender ke FBX Binary 7.4 atau .glb.`
    );
  }
  if (lower.includes('unknown format')) {
    return new Error(
      `Format isi file ${ext} tidak dikenali (kemungkinan rusak atau bukan file 3D asli). Coba konversi ke .glb.`
    );
  }
  if (rawMsg) {
    return new Error(`Gagal membaca ${ext}: ${rawMsg}`);
  }
  return new Error(`Gagal membaca file ${ext}. Pastikan file tidak rusak atau coba format .glb.`);
}

export async function loadCustom3DFile(
  file: File,
  extraFiles: File[] = []
): Promise<LoadedCustomModel> {
  const lower = file.name.toLowerCase().trim();

  if (lower.endsWith('.bussidvehicle') || lower.endsWith('.bussidmod') || lower.endsWith('.bussidlivery')) {
    throw new Error('File mod BUSSID terenkripsi tidak bisa dibaca langsung. Gunakan file 3D standar (.fbx, .obj, .glb).');
  }
  if (lower.endsWith('.zip') || lower.endsWith('.rar') || lower.endsWith('.7z')) {
    throw new Error('File arsip (.zip/.rar) belum bisa dibuka langsung. Ekstrak dulu, lalu pilih file .fbx / .obj / .glb.');
  }

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('File kosong (0 byte). Pastikan file sudah selesai diunduh.');
  }
  if (isZipMagic(buffer) && !lower.endsWith('.glb')) {
    throw new Error('File ini sebenarnya berformat ZIP/arsip. Ekstrak dulu lalu pilih file .fbx, .obj, atau .glb di dalamnya.');
  }

  const { manager, blobUrls, getMissingTextures } = createScopedLoadingManager(extraFiles);

  try {
    if (lower.endsWith('.fbx')) {
      const loader = new FBXLoader(manager);
      const raw = loader.parse(buffer, '');
      return normalizeModel(raw, file.name, 'FBX', getMissingTextures(), blobUrls);
    }

    if (lower.endsWith('.obj')) {
      const text = new TextDecoder().decode(buffer);
      const objLoader = new OBJLoader(manager);
      const mtlFile = extraFiles.find((f) => f.name.toLowerCase().endsWith('.mtl'));
      if (mtlFile) {
        const mtlText = await mtlFile.text();
        const mtlLoader = new MTLLoader(manager);
        const materials = mtlLoader.parse(mtlText, '');
        materials.preload();
        objLoader.setMaterials(materials);
      }
      const raw = objLoader.parse(text);
      return normalizeModel(raw, file.name, 'OBJ', getMissingTextures(), blobUrls);
    }

    if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
      const loader = new GLTFLoader(manager);
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        loader.parse(
          buffer,
          '',
          (res) => resolve(res),
          (err) => reject(err)
        );
      });
      return normalizeModel(gltf.scene, file.name, 'GLTF', getMissingTextures(), blobUrls);
    }

    throw new Error(
      `Format "${file.name}" belum didukung. Pilih file .fbx, .obj, atau .glb/.gltf.`
    );
  } catch (err) {
    for (const url of blobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup failure
      }
    }
    if (err instanceof Error && (
      err.message.includes('mesh kosong') ||
      err.message.includes('BUSSID') ||
      err.message.includes('ZIP') ||
      err.message.includes('belum didukung')
    )) {
      throw err;
    }
    const ext = lower.slice(lower.lastIndexOf('.')) || '3D';
    throw formatParseError(err, ext);
  }
}
