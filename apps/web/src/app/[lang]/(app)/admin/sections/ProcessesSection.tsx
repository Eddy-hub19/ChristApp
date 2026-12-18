"use client";

import AdminProcesses from "../AdminProcesses";

/** «Процессы»: нагрузка процесса Node.js, БД, реалтайм (существующая панель; данные грузятся только на этом разделе). */
export default function ProcessesSection() {
  return <AdminProcesses active />;
}
