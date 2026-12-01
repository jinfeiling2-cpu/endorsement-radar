type Rule = { allow: boolean; path: string };
type Group = { agents: string[]; rules: Rule[] };

function parseRobots(body: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const splitAt = line.indexOf(":");
    if (splitAt < 0) continue;
    const key = line.slice(0, splitAt).trim().toLowerCase();
    const value = line.slice(splitAt + 1).trim();
    if (key === "user-agent") {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if ((key === "allow" || key === "disallow") && current) {
      current.rules.push({ allow: key === "allow", path: value });
    }
  }
  return groups;
}

export function robotsAllows(body: string, path: string, agent = "endorsementradar") {
  const groups = parseRobots(body);
  const name = agent.toLowerCase();
  const specific = groups.filter((group) => group.agents.some((item) => item !== "*" && name.startsWith(item)));
  const chosen = specific.length ? specific : groups.filter((group) => group.agents.includes("*"));
  const rules = chosen
    .flatMap((group) => group.rules)
    .filter((rule) => rule.path === "" || path.startsWith(rule.path));
  if (!rules.length) return true;
  rules.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return rules[0].allow || rules[0].path === "";
}
