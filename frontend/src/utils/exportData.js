import * as XLSX from 'xlsx';

const buildRows = (transactions) =>
  transactions.map((t) => ({
    Date: new Date(t.date).toISOString().split('T')[0],
    Type: t.type,
    Category: t.category,
    Amount: t.amount,
    PaymentMethod: t.paymentMethod,
    Notes: t.notes || '',
  }));

export const exportToCSV = (transactions, filename = 'transactions.csv') => {
  const rows = buildRows(transactions);
  const sheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(sheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const exportToExcel = (transactions, filename = 'transactions.xlsx') => {
  const rows = buildRows(transactions);
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(workbook, sheet, 'Transactions');
  XLSX.writeFile(workbook, filename);
};
