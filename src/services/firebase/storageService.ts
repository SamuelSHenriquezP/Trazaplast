import { ref, uploadString } from 'firebase/storage';
import { getFirebaseServices } from './firebaseConfig';

/**
 * Sube una imagen o evidencia en Data URL a Firebase Storage y devuelve la ruta privada del objeto.
 * Si Firebase Storage no está configurado, devuelve el mismo dataUrl para operar localmente.
 */
export async function uploadEvidenceDataUrl(params: {
  folder: 'reports' | 'lots' | 'deliveries';
  entityId: string;
  fileName: string;
  dataUrl: string;
}): Promise<string> {
  const services = getFirebaseServices();
  if (!services) return params.dataUrl;

  const uid = services.auth.currentUser?.uid;
  if (!uid) throw Error('Se requiere sesión');
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(
    services.storage,
    `${params.folder}/${uid}/${params.entityId}/${Date.now()}_${safeName}`,
  );
  await uploadString(storageRef, params.dataUrl, 'data_url');
  return storageRef.fullPath;
}
