// Repair workflow stages (keys must match backend REPAIR_STAGES).
export const STAGES = [
  { key: "received", label: "Recebido" },
  { key: "diagnosis", label: "Em diagnóstico" },
  { key: "waiting_parts", label: "A aguardar peças" },
  { key: "repairing", label: "Em reparação" },
  { key: "ready", label: "Pronto para levantamento" },
  { key: "delivered", label: "Entregue" },
];

export const stageLabel = (key) => STAGES.find((s) => s.key === key)?.label || "Sem estado";
export const stageIndex = (key) => STAGES.findIndex((s) => s.key === key);
