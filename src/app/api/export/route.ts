import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getRedis, ENTRIES_KEY } from "@/lib/redis";
import type { Entry } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const redis = getRedis();
  const entries = await redis.lrange<Entry>(ENTRIES_KEY, 0, -1);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Insights");

  sheet.columns = [
    { header: "No", key: "no", width: 6 },
    { header: "Hari/Tanggal Insight", key: "date", width: 28 },
    { header: "Nama Dokter", key: "doctorName", width: 20 },
    { header: "Asal RS", key: "hospital", width: 24 },
    { header: "Topik Insight", key: "topic", width: 24 },
    { header: "Insight Polished", key: "polishedText", width: 60 },
    { header: "Action to Do", key: "actionToDo", width: 30 },
  ];
  sheet.getRow(1).font = { bold: true };

  entries.forEach((entry, index) => {
    sheet.addRow({
      no: index + 1,
      date: new Date(entry.createdAt).toLocaleDateString("id-ID", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
      doctorName: entry.doctorName ?? "N/A",
      hospital: entry.hospital ?? "N/A",
      topic: entry.topic ?? "N/A",
      polishedText: entry.polishedText,
      actionToDo: entry.actionToDo ?? "N/A",
    });
  });

  sheet.getColumn("polishedText").alignment = { wrapText: true, vertical: "top" };
  sheet.getColumn("actionToDo").alignment = { wrapText: true, vertical: "top" };

  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="insight-notepad-export-${Date.now()}.xlsx"`,
    },
  });
}
