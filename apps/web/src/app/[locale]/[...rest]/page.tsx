import { notFound } from 'next/navigation';

/** Đường dẫn không khớp route nào vẫn hiện trang 404 có header và footer. */
export default function CatchAll() {
  notFound();
}
