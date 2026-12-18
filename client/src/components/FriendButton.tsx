import { Check, UserCheck, UserMinus, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { useToast } from "../context/ToastContext";
import { api, errorMessage } from "../lib/api";
import type { FriendState } from "../types";
import ConfirmDialog from "./ConfirmDialog";

interface Props {
  userId: number;
  name: string;
  state: FriendState;
  requestId: number | null;
  acceptsRequests?: boolean;
  onChanged: () => void;
}

export default function FriendButton({ userId, name, state, requestId, acceptsRequests = true, onChanged }: Props) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      showToast(message);
      onChanged();
    } catch (e) {
      showToast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  if (state === "self") return null;

  if (state === "friends") {
    return (
      <>
        <button className="btn btn-ghost" onClick={() => setConfirm(true)} disabled={busy}><UserCheck size={16} /> Friends</button>
        <ConfirmDialog open={confirm} title={`Unfriend ${name}?`} message="You will no longer see each other's friends-only posts." confirmLabel="Unfriend" onConfirm={() => { setConfirm(false); run(() => api.del(`/friends/${userId}`), "Removed from friends"); }} onCancel={() => setConfirm(false)} />
      </>
    );
  }
  if (state === "sent") {
    return <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.del(`/friends/requests/${requestId}`), "Friend request cancelled")}><X size={16} /> Request sent (Cancel)</button>;
  }
  if (state === "received") {
    return (
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.post(`/friends/requests/${requestId}/accept`), "Friend request accepted")}><Check size={16} /> Accept</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.post(`/friends/requests/${requestId}/decline`), "Friend request declined")}><X size={16} /> Decline</button>
      </div>
    );
  }
  if (!acceptsRequests) {
    return <button className="btn btn-ghost" disabled title="This person is not accepting friend requests"><UserMinus size={16} /> Not accepting requests</button>;
  }
  return <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.post("/friends/requests", { userId }), "Friend request sent")}><UserPlus size={16} /> Add friend</button>;
}
