const integerFormat = new Intl.NumberFormat('vi-VN');
export const formatTokenCount = (value?: number) => value == null ? '—' : integerFormat.format(value);
