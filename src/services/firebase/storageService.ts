import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { getFirebaseServices } from './firebaseConfig';

/**
 * Sube una imagen o evidencia en Data URL a Firebase Storage y devuelve su URL pública/autorizada.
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

  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(
    services.storage,
    `${params.folder}/${params.entityId}/${Date.now()}_${safeName}`,
  );
  await uploadString(storageRef, params.dataUrl, 'data_url');
  return getDownloadURL(storageRef);
}
