import "server-only";
import writeExcelFile from "write-excel-file/node";

export async function workbookResponse(sheet: string, filename: string, headers: string[], widths: number[], rows: (string | number | null)[][]) {
  const buffer = await writeExcelFile([headers.map(value => ({ value, fontWeight: "bold" as const })), ...rows], {
    sheet, stickyRowsCount: 1, columns: widths.map(width => ({ width })),
  }).toBuffer();
  return new Response(new Uint8Array(buffer), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
    "Cache-Control": "private, no-store",
  } });
}
