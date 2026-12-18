export function mapAuthError(err: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('email rate limit exceeded') || lower.includes('over_email_send_rate_limit')) {
    return 'Batas pengiriman email Supabase tercapai. Matikan "Confirm email" di Supabase Dashboard (Authentication → Providers → Email) atau tunggu beberapa saat.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek inbox/spam email Anda, atau konfirmasi user / matikan "Confirm email" di Supabase Dashboard.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah.';
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk.';
  }
  if (lower.includes('signup is disabled')) {
    return 'Pendaftaran sedang dinonaktifkan di pengaturan Supabase Auth.';
  }

  return raw || fallback;
}
