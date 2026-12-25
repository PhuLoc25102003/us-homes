/**
 * Gọi `onNear` một lần khi phần tử sắp cuộn tới, cách màn hình `margin`. Trả về hàm ngừng theo dõi.
 * Phần tử đang nằm sẵn trong khoảng đó thì được gọi ngay sau khi trang dựng xong.
 */
export function whenNear(element: Element, margin: string, onNear: () => void) {
  const options: IntersectionObserverInit & { scrollMargin: string } = {
    rootMargin: margin,
    // Danh sách cuộn trong khung riêng, như hộp thư. TypeScript chưa khai báo thuộc tính này.
    scrollMargin: margin,
  };
  const observer = new IntersectionObserver((entries) => {
    if (!entries.at(-1)?.isIntersecting) return;
    observer.disconnect();
    onNear();
  }, options);
  observer.observe(element);
  return () => observer.disconnect();
}
