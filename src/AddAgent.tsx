/**
 * "Add Eve": the organization's agents, offered to the meeting's host. Adding one authorizes it to take part in this
 * meeting and starts its execution under the organization's own delegation, in the agent's application. It never
 * grants the agent authority to act for anyone: repository changes and other consequential actions keep their own
 * grants and need a person's approval of the exact call.
 *
 * Administrators also get the registration form and the list of registered agents (AgentRegistry). The host of a
 * meeting is not thereby an administrator: registering needs the agents.manage permission, which the server checks.
 */
import { useState } from "react";
import { useFeltKit, useQueryState, useSession } from "@feltdb/feltkit/react";
import { api } from "../feltkit/_generated/api";
import { AgentRegistry } from "./AgentRegistry";
import { canManageAgents, whoRegistered } from "./agent-admin";

const STATUS: Record<string, string> = { invited: "Invited", started: "Running · joining the meeting", failed: "Could not start", removed: "Removed" };

/**
 * Being invited is not enough: the server refuses every agent the organization has not registered (feltkit/_meeting.ts requireStanding).
 * An administrator registers agents in the form above; everyone else is told who to ask.
 */
function RegistrationNote({ canManage, registrars }: { canManage: boolean; registrars: string[] }) {
  if (canManage) {
    return (
      <p className="small-text warn-text">
        An agent can attend only if it is registered as one of this organization's agents. Listing an id in People, or opening the meeting to agents, does not register it. Register it with the form above; it then appears in this list.
      </p>
    );
  }
  return (
    <p className="small-text warn-text">
      An agent can attend only if an administrator has registered its id as one of this organization's agents. Listing an id in People, or opening the meeting to agents, does not register it: an unregistered agent is refused with "not one of this organization's active agents". Ask an administrator to register it first{registrars.length ? ` (${registrars.join(", ")} registered this organization's agents so far)` : ""}; it then appears here.
    </p>
  );
}

export function OrgAgents({ code, isHost, onError }: { code: string; isHost: boolean; onError: (e: unknown) => void }) {
  const { session } = useSession();
  const canManage = canManageAgents(session?.permissions);
  return (
    <>
      {canManage && <AgentRegistry onError={onError} />}
      <MeetingAgents code={code} isHost={isHost} canManage={canManage} onError={onError} />
    </>
  );
}

function MeetingAgents({ code, isHost, canManage, onError }: { code: string; isHost: boolean; canManage: boolean; onError: (e: unknown) => void }) {
  const agents = useQueryState(api.orgagents.forMeeting, { code });
  const client = useFeltKit();
  const [busy, setBusy] = useState<string | null>(null);
  const act = async (fn: typeof api.orgagents.add | typeof api.orgagents.remove, principalId: string) => {
    setBusy(principalId);
    try {
      const result: any = await client.action(fn as never, { code, principalId } as never);
      if (result.status === "failed") onError(new Error(`It is invited, but its execution did not start: ${result.detail}`));
    } catch (e) {
      onError(e);
    } finally {
      setBusy(null);
    }
  };
  const registrars = whoRegistered(agents.data ?? []);
  const list = (agents.data ?? []).filter((a: any) => a.status === "active");
  if (!list.length) return (
    <div className="stack">
      <p className="small-text muted">{canManage ? "This organization has no active agents. Register one with the form above." : "This organization has no active agents. An administrator registers them."}</p>
      <RegistrationNote canManage={canManage} registrars={registrars} />
    </div>
  );
  return (
    <div className="stack">
      <RegistrationNote canManage={canManage} registrars={registrars} />
      {list.map((a: any) => {
        const here = a.participation && a.participation.status !== "removed";
        return (
          <div key={a.principalId} className="agent-card">
            <div className="agent-card-head">
              <b>{a.name}</b>
              <span className="badge agent-badge">Organization-owned agent · Enabled</span>
            </div>
            {a.purpose && <p className="small-text">{a.purpose}</p>}
            {a.operatedBy && <p className="small-text muted">Operated by {a.operatedBy}</p>}
            <p className="small-text muted">In this meeting, {a.name} may:</p>
            <ul className="small-text">
              <li>read authorized meeting context, chat, captions and observations</li>
              <li>take part in the conversation</li>
              <li>track decisions and action items (an agent's decision is a proposal until a person confirms it)</li>
              {a.connector && <li>work under the organization's preconfigured delegation</li>}
            </ul>
            <p className="small-text muted">Repository changes and other consequential actions keep their own grants and need a person's approval of the exact call.</p>
            {a.participation && (
              <p className="small-text">
                {STATUS[a.participation.status] ?? a.participation.status} · added by {a.participation.addedByName}
                {a.participation.detail ? ` · ${a.participation.detail}` : ""}
              </p>
            )}
            {isHost ? (
              here ? (
                <button className="secondary small" disabled={busy === a.principalId} onClick={() => void act(api.orgagents.remove, a.principalId)}>Remove {a.name} from this meeting</button>
              ) : (
                <button className="primary small" disabled={busy === a.principalId} onClick={() => void act(api.orgagents.add, a.principalId)}>{busy === a.principalId ? "Adding…" : `Add ${a.name}`}</button>
              )
            ) : (
              !here && <p className="small-text muted">The host can add {a.name}.</p>
            )}
            {a.connector === "eve" && <MultiplayerNote name={a.name} />}
            <p className="small-text muted">Authorized by organization policy.</p>
          </div>
        );
      })}
    </div>
  );
}

/** Where an Eve-connected agent's work goes: Multiplayer, its own application, for the person's go-ahead. */
function MultiplayerNote({ name }: { name: string }) {
  const apps = useQueryState(api.orgapps.list, {}).data;
  if (!apps?.multiplayer) return null;
  return <p className="small-text">Work you ask {name} for here is posted to <a href={apps.multiplayer.url} target="_blank" rel="noreferrer">Multiplayer ↗</a>, where the person it is for hands it over before anything runs. Results and evidence come back to this meeting's action items.</p>;
}

