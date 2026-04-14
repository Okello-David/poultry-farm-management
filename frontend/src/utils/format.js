export const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
};

export const formatCurrency = (amount) => {
  if (amount === null || amount === undefined) return 'UGX 0';
  const num = parseFloat(amount) || 0;
  return `UGX ${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

export const formatNumber = (num) => {
  if (num === null || num === undefined) return '0';
  return parseFloat(num).toLocaleString('en-US');
};