// Solo datos sintéticos del proyecto local demo-trazaplast.
export async function seedRole(uid: string, role: string, active = true) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!/^127\.0\.0\.1:\d+$/.test(host ?? '')) throw Error('Se requiere el emulador local');
  const response = await fetch(
    'http://' + host + '/v1/projects/demo-trazaplast/databases/(default)/documents/users/' + uid,
    {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          uid: { stringValue: uid },
          role: { stringValue: role },
          active: { booleanValue: active },
        },
      }),
    },
  );
  if (!response.ok) throw Error('No se pudo preparar el perfil de prueba');
}
export function token(
  uid: string,
  verified = true,
  provider: 'password' | 'github.com' | 'anonymous' = 'password',
) {
  return {
    sub: uid,
    email: uid + '@example.test',
    email_verified: verified,
    firebase: { sign_in_provider: provider, identities: {} },
  };
}
