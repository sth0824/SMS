"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import Header from "@/components/Header";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Select, TextInput, Textarea } from "@/components/ui/Field";
import SetupBanner from "@/components/ui/SetupBanner";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const STATUSES = ["접수", "진행 중", "완료", "보류"] as const;
type Status = (typeof STATUSES)[number];
const DOT: Record<Status, string> = {
  "접수": "bg-samsung",
  "진행 중": "bg-warning",
  "완료": "bg-success",
  "보류": "bg-gray-400",
};
const KINDS = ["오류", "개선", "기타"] as const;
const KIND_STYLE: Record<string, string> = {
  "오류": "bg-red-50 text-danger",
  "개선": "bg-samsung-pale text-samsung",
  "기타": "bg-gray-100 text-gray-500",
};

type Req = {
  id: string;
  kind: string;
  title: string;
  body: string;
  author: string | null;
  status: Status;
  created_at: string;
  replies: { id: string; text: string }[];
};

async function fetchRequests(): Promise<Req[]> {
  const { data, error } = await supabase
    .from("requests")
    .select("*, replies:request_replies(id, text, created_at)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "request_replies", ascending: true });
  if (error) throw error;
  return data ?? [];
}

const day = (iso: string) => new Date(iso).toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit" });

export default function RequestsPage() {
  const { data, error, mutate } = useSWR(isSupabaseConfigured ? "requests" : null, fetchRequests);
  const items = data ?? [];
  const [filter, setFilter] = useState<Status | "전체">("전체");
  const [openId, setOpenId] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [form, setForm] = useState({ kind: "개선", title: "", body: "", author: "" });
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel("requests-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "requests" }, () => mutate())
      .on("postgres_changes", { event: "*", schema: "public", table: "request_replies" }, () => mutate())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [mutate]);

  const shown = items.filter((r) => filter === "전체" || r.status === filter);
  const current = items.find((r) => r.id === openId);

  async function write(query: PromiseLike<{ error: { message: string } | null }>, done?: () => void) {
    setBusy(true);
    const { error } = await query;
    setBusy(false);
    if (error) return alert("저장하지 못했습니다: " + error.message);
    done?.();
    mutate();
  }

  function submit() {
    const title = form.title.trim();
    if (!title) return;
    const row = { ...form, title, author: form.author.trim() || null };
    write(supabase.from("requests").insert(row), () => {
      setForm({ kind: "개선", title: "", body: "", author: "" });
      setWriting(false);
    });
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        {!isSupabaseConfigured && <SetupBanner />}
        {error && <p className="mb-3 text-sm text-danger">요청 목록을 불러오지 못했습니다.</p>}
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">요청함</h1>
          <Button onClick={() => setWriting(true)}>+ 요청 남기기</Button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {(["전체", ...STATUSES] as const).map((s) => (
            <Button key={s} size="sm" variant={filter === s ? "primary" : "secondary"} onClick={() => setFilter(s)}>
              {s} {s === "전체" ? items.length : items.filter((r) => r.status === s).length}
            </Button>
          ))}
        </div>

        <section className="overflow-hidden rounded-xl border border-gray-200/60 bg-white/90 shadow-elevated">
          {shown.length === 0 && <p className="p-5 text-sm text-gray-400">해당하는 요청이 없습니다.</p>}
          {shown.map((r) => (
            <button key={r.id} onClick={() => setOpenId(r.id)} className="flex w-full items-center gap-3 border-b border-gray-100 px-5 py-3.5 text-left last:border-0 hover:bg-gray-50">
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${KIND_STYLE[r.kind]}`}>{r.kind}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-gray-900">{r.title}</span>
                <span className="block text-xs text-gray-400">
                  {r.author ?? "익명"} · {day(r.created_at)}{r.replies.length > 0 && ` · 답글 ${r.replies.length}`}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-gray-700">
                <span className={`h-2 w-2 rounded-full ${DOT[r.status]}`} />
                {r.status}
              </span>
            </button>
          ))}
        </section>
      </main>

      <Modal open={writing} onClose={() => setWriting(false)} title="요청 남기기">
        <Field label="종류">
          <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </Select>
        </Field>
        <Field label="제목">
          <TextInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="한 줄로 적어 주세요" />
        </Field>
        <Field label="내용">
          <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </Field>
        <Field label="작성자 (선택)">
          <TextInput value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="비워 두면 익명" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setWriting(false)}>취소</Button>
          <Button onClick={submit} disabled={busy || !form.title.trim()}>등록</Button>
        </div>
      </Modal>

      <Modal open={!!current} onClose={() => { setOpenId(null); setReply(""); setConfirmDelete(false); }} title={current?.title}>
        {current && (
          <>
            <p className="mb-1 text-xs text-gray-400">{current.kind} · {current.author ?? "익명"} · {day(current.created_at)}</p>
            <p className="mb-4 text-sm text-gray-700">{current.body}</p>
            <Field label="처리 상태">
              <Select value={current.status} onChange={(e) => write(supabase.from("requests").update({ status: e.target.value }).eq("id", current.id))}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            {current.replies.map((c) => (
              <p key={c.id} className="mb-2 rounded-card bg-gray-100 px-3 py-2 text-sm text-gray-700">{c.text}</p>
            ))}
            <div className="mt-3 flex gap-2">
              <TextInput value={reply} onChange={(e) => setReply(e.target.value)} placeholder="답글" />
              <Button
                className="shrink-0"
                disabled={busy || !reply.trim()}
                onClick={() => write(supabase.from("request_replies").insert({ request_id: current.id, text: reply.trim() }), () => setReply(""))}
              >
                등록
              </Button>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2 border-t border-gray-100 pt-3">
              {confirmDelete ? (
                <>
                  <span className="mr-auto text-xs text-gray-500">이 요청을 삭제할까요?</span>
                  <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
                    취소
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busy}
                    onClick={() =>
                      write(
                        supabase.from("requests").update({ deleted_at: new Date().toISOString() }).eq("id", current.id),
                        () => { setOpenId(null); setReply(""); setConfirmDelete(false); }
                      )
                    }
                  >
                    삭제
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>
                  삭제
                </Button>
              )}
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
