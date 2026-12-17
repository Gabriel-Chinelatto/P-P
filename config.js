// Configuração do P&P. Os valores são preenchidos no dia da publicação (ver COMO-PUBLICAR.md).
//
// Supabase (plano gratuito): Supabase > projeto > Project Settings > API Keys.
// A chave "publishable" (antiga "anon") é pública por natureza: quem protege os dados são as regras do setup.sql.
// Enquanto os dois estiverem vazios, o app roda em MODO DEMONSTRAÇÃO:
// os dados ficam só no aparelho e não sincronizam entre os dois iPhones.

export const SUPABASE_URL = 'https://wbxkjvsevkjoflvaddme.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_FbAwYDfzqbn58ugUdTm6wA_VXwm7mT6';

// Notificações no celular: chave PÚBLICA do par VAPID (a privada fica só no Supabase, como segredo).
export const VAPID_PUBLIC_KEY = 'BGe0bGhElk-hljvtBbDTWdWiqJfcTfGwUug2tCBYOhBE72SWUdzr5bUjGbTfm5l91VhZcY40c3k4bzgtWbieMQw';
