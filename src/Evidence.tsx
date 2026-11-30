/**
 * The evidence linked to an action item (actions.addEvidence): a deployment's URL, an agent's session, a pull request,
 * an observation. It says where to look and who linked it; it is not proof by being here. Only https links are linked
 * (the server accepts no other), and each opens in a new tab.
 */
type Item = { kind: "pull_request" | "observation" | "agent_session" | "link"; ref: string; url?: string; note?: string; addedByName: string };

const LABEL: Record<Item["kind"], string> = { link: "Link", agent_session: "Agent session", pull_request: "Pull request", observation: "Observation" };

export function EvidenceList({ items }: { items?: Item[] }) {
  if (!items?.length) return null;
  return (
    <ul className="evidence">
      {items.map((e, i) => (
        <li key={`${e.kind}:${e.ref}:${i}`} className="small-text">
          <span className="evidence-kind">{LABEL[e.kind]}</span>{" "}
          {e.url && /^https:\/\//.test(e.url) ? <a href={e.url} target="_blank" rel="noreferrer">{e.url.replace(/^https:\/\//, "")}</a> : <code>{e.ref}</code>}
          {e.note ? <span className="muted"> · {e.note}</span> : null}
          <span className="muted"> · linked by {e.addedByName}</span>
        </li>
      ))}
    </ul>
  );
}
