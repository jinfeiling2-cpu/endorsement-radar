export const statusText: Record<string, string> = {
  verified: "已核实",
  pending: "待核实",
  conflicting: "来源冲突",
  expired: "已过期",
  withdrawn: "已撤回",
};

export const valueText: Record<string, string> = {
  economic: "经济价值",
  emotional: "情绪价值",
  social: "社交价值",
  experiential: "体验价值",
  learning: "学习价值",
  public: "公共价值",
};

export function statusLabel(status: string) {
  return statusText[status] ?? status;
}

export function valueLabel(value: string) {
  return valueText[value] ?? value;
}
