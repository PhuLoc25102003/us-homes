import { AuthPanel } from './auth-panel';

/** Tiêu đề lớn của các trang phụ, như quên mật khẩu. */
export function AuthHeading({ title }: { title: string }) {
  return (
    <AuthPanel>
      <h1 className="rise-in font-display text-hero font-light text-balance">{title}</h1>
    </AuthPanel>
  );
}
