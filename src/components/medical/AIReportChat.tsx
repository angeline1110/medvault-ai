
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  Sparkles,
  Send,
  Trash2,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  User,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  getReportChatHistory,
  sendReportChatMessage,
  clearReportChatHistory,
} from "../../services/aiReportService";

import { ApiError } from "../../services/api";

import type {
  AIChatMessage,
} from "../../types/aiReports";

interface Props {
  recordId: number;
  recordTitle: string;
  onUnauthorized: () => void;
  onBusyChange: (busy: boolean) => void;
}

const suggestedQuestions = [
  "Explain my report in simple words.",
  "What are the key findings?",
  "Are there any abnormal findings?",
  "Explain the medical terminology.",
  "What questions should I ask my doctor?",
];

function AIReportChat({
  recordId,
  recordTitle,
  onUnauthorized,
  onBusyChange,
}: Props) {

  const [messages, setMessages] =
    useState<AIChatMessage[]>([]);

  const [question, setQuestion] = useState("");
  const [composerHeight, setComposerHeight] =
  useState(180);

const [composerCollapsed, setComposerCollapsed] =
  useState(false);

const [isResizing, setIsResizing] =
  useState(false);

const chatContainerRef =
  useRef<HTMLDivElement>(null);

const resizeStartY = useRef(0);

const resizeStartHeight = useRef(180);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [pendingQuestion, setPendingQuestion] =
    useState("");

  const [model, setModel] = useState("");

  const [disclaimer, setDisclaimer] = useState(
    "AI-generated information may contain errors. " +
    "It is not a medical diagnosis or a substitute " +
    "for professional medical advice."
  );

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requestInProgress = useRef(false);

  const busy = sending || clearing;

  const clampComposerHeight = (height: number) => {
  const containerHeight =
    chatContainerRef.current?.clientHeight ?? 500;

  const maxHeight = Math.max(
    60,
    Math.min(400, containerHeight - 220)
  );

  return Math.max(60, Math.min(maxHeight, height));
};

useEffect(() => {

  if (!isResizing) return;

  const handlePointerMove = (event: PointerEvent) => {

    const difference =
      resizeStartY.current - event.clientY;

    setComposerHeight(
      clampComposerHeight(
        resizeStartHeight.current + difference
      )
    );

  };

  const handlePointerUp = () => {
    setIsResizing(false);
  };

  const previousCursor = document.body.style.cursor;
  const previousUserSelect = document.body.style.userSelect;

  document.body.style.cursor = "ns-resize";
  document.body.style.userSelect = "none";

  window.addEventListener(
    "pointermove",
    handlePointerMove
  );

  window.addEventListener(
    "pointerup",
    handlePointerUp
  );

  window.addEventListener(
    "pointercancel",
    handlePointerUp
  );

  window.addEventListener(
    "blur",
    handlePointerUp
  );

  return () => {

    document.body.style.cursor = previousCursor;
    document.body.style.userSelect = previousUserSelect;

    window.removeEventListener(
      "pointermove",
      handlePointerMove
    );

    window.removeEventListener(
      "pointerup",
      handlePointerUp
    );

    window.removeEventListener(
      "pointercancel",
      handlePointerUp
    );

    window.removeEventListener(
      "blur",
      handlePointerUp
    );

  };

}, [isResizing]);

  // Load saved conversation

  useEffect(() => {

    let cancelled = false;

    const loadHistory = async () => {

      setLoading(true);
      setError("");
      setLoadFailed(false);
      setMessages([]);
      setConfirmed(false);

      try {

        const data =
          await getReportChatHistory(recordId);

        if (!cancelled) {
          setMessages(data.messages);
        }

      } catch (err) {

        if (cancelled) return;

        if (
          err instanceof ApiError &&
          err.status === 401
        ) {
          onUnauthorized();
          return;
        }

        setLoadFailed(true);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load conversation."
        );

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    };

    void loadHistory();

    return () => {
      cancelled = true;
    };

  }, [recordId, onUnauthorized, reloadCount]);

  // Scroll to newest message

  useEffect(() => {

    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });

  }, [messages, pendingQuestion, sending]);

  // Format timestamps returned by backend

  const formatTime = (timestamp: string) => {

    const normalized =
      timestamp.endsWith("Z") ||
      /[+-]\d{2}:\d{2}$/.test(timestamp)
        ? timestamp
        : `${timestamp}Z`;

    return new Date(normalized).toLocaleString(
      "en-IN",
      {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }
    );

  };

  // Send question

  const handleSend = async (
    event: FormEvent<HTMLFormElement>
  ) => {

    event.preventDefault();

    const text = question.trim();

    if (
      !text ||
      text.length > 2000 ||
      !confirmed ||
      loading ||
      loadFailed ||
      requestInProgress.current
    ) {
      return;
    }

    requestInProgress.current = true;

    onBusyChange(true);
    setSending(true);
    setError("");
    setPendingQuestion(text);
    setQuestion("");

    try {

      const data = await sendReportChatMessage(
        recordId,
        text,
        confirmed
      );

      setMessages((previous) => [
        ...previous,
        data.user_message,
        data.assistant_message,
      ]);

      setModel(data.model);
      setDisclaimer(data.disclaimer);

    } catch (err) {

      setQuestion(text);

      if (
        err instanceof ApiError &&
        err.status === 401
      ) {
        onUnauthorized();
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate a response."
      );

    } finally {

      setPendingQuestion("");
      setSending(false);
      setConfirmed(false);

      requestInProgress.current = false;

      onBusyChange(false);

    }

  };

  // Clear conversation

  const handleClear = async () => {

    if (
      requestInProgress.current ||
      messages.length === 0
    ) {
      return;
    }

    const proceed = window.confirm(
      "Clear this conversation? " +
      "All locally saved chat messages for this " +
      "report will be deleted. Your original report " +
      "and AI summary will remain available. " +
      "This does not delete data held by external AI providers."
    );

    if (!proceed) return;

    requestInProgress.current = true;

    onBusyChange(true);
    setClearing(true);
    setError("");

    try {

      await clearReportChatHistory(recordId);

      setMessages([]);
      setQuestion("");
      setConfirmed(false);
      setModel("");

    } catch (err) {

      if (
        err instanceof ApiError &&
        err.status === 401
      ) {
        onUnauthorized();
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to clear conversation."
      );

    } finally {

      setClearing(false);
      requestInProgress.current = false;

      onBusyChange(false);

    }

  };

  const selectQuestion = (text: string) => {

    setQuestion(text);
    inputRef.current?.focus();

  };

  return (

    <div
  ref={chatContainerRef}
  className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50"
>

      {/* Conversation header */}

      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">

        <div className="min-w-0">

          <div className="flex items-center gap-2">

            <MessageCircle
              size={18}
              className="text-purple-600"
            />

            <h3 className="text-sm font-semibold text-slate-900">
              Report Conversation
            </h3>

          </div>

          <p className="mt-1 truncate text-xs text-slate-500">
            {recordTitle}
          </p>

        </div>

        <button
          type="button"
          onClick={() => void handleClear()}
          disabled={
            busy ||
            loading ||
            loadFailed ||
            messages.length === 0
          }
          className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
        >

          {clearing ? (
            <RefreshCw
              size={15}
              className="animate-spin"
            />
          ) : (
            <Trash2 size={15} />
          )}

          Clear chat

        </button>

      </div>

      {/* Conversation area */}

      <div
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-2"
        role="log"
        aria-label="Report conversation"
        aria-live="polite"
      >

        {/* Loading */}

        {loading && (

          <div className="py-12 text-center">

            <RefreshCw
              size={30}
              className="mx-auto animate-spin text-purple-600"
            />

            <p className="mt-3 text-sm text-slate-500">
              Loading your conversation...
            </p>

          </div>

        )}

        {/* Error */}

        {error && (

          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
          >

            <AlertCircle
              size={19}
              className="shrink-0"
            />

            <div className="flex-1">

              <p className="text-sm">{error}</p>

              {!busy && (

                <button
                  type="button"
                  onClick={() =>
                    setReloadCount(
                      (previous) => previous + 1
                    )
                  }
                  className="mt-2 text-xs font-semibold underline"
                >
                  Reload conversation
                </button>

              )}

            </div>

          </div>

        )}

        {/* Empty conversation */}

        {!loading &&
          !loadFailed &&
          messages.length === 0 &&
          !sending && (

          <div className="py-8 text-center">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">

              <Sparkles size={32} />

            </div>

            <h3 className="mt-5 text-xl font-bold text-slate-900">
              Chat with your medical report
            </h3>

            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
              Ask questions about the findings,
              medical terminology and information
              in your uploaded document.
            </p>

            <p className="mt-3 text-xs text-slate-400">
              Written medical findings only.
              AI cannot independently interpret
              diagnostic scans or ECG waveforms.
            </p>

            <div className="mx-auto mt-6 grid max-w-lg gap-2 sm:grid-cols-2">

              {suggestedQuestions.map((item) => (

                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    selectQuestion(item)
                  }
                  disabled={busy}
                  className="rounded-xl border border-purple-200 bg-white p-3 text-left text-xs font-medium text-purple-700 transition hover:bg-purple-50 disabled:opacity-50"
                >

                  {item}

                </button>

              ))}

            </div>

          </div>

        )}

        {/* Saved messages */}

        {!loading &&
          messages.map((message) => (

          <div
            key={message.id}
            className={`flex items-start gap-3 ${
              message.role === "user"
                ? "flex-row-reverse"
                : ""
            }`}
          >

            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                message.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-purple-100 text-purple-600"
              }`}
            >

              {message.role === "user" ? (
                <User size={18} />
              ) : (
                <Sparkles size={18} />
              )}

            </div>

            <div
              className={`min-w-0 max-w-[88%] rounded-2xl p-4 shadow-sm ${
                message.role === "user"
                  ? "rounded-tr-sm bg-blue-600 text-white"
                  : "rounded-tl-sm border border-slate-200 bg-white text-slate-700"
              }`}
            >

              <p
                className={`mb-2 text-xs font-semibold ${
                  message.role === "user"
                    ? "text-blue-100"
                    : "text-purple-600"
                }`}
              >

                {message.role === "user"
                  ? "You"
                  : "MedVault AI"}

              </p>

              {message.role === "assistant" ? (

                <div className="break-words text-sm leading-relaxed [&_p]:my-2 [&_h1]:my-3 [&_h1]:font-bold [&_h2]:my-3 [&_h2]:font-bold [&_h3]:my-3 [&_h3]:font-semibold [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:font-semibold [&_hr]:my-4 [&_hr]:border-slate-200 [&_table]:w-full [&_th]:border [&_th]:border-slate-200 [&_th]:p-2 [&_td]:border [&_td]:border-slate-200 [&_td]:p-2 [&_pre]:overflow-x-auto">

                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    skipHtml
                    components={{
                      a: ({ children }) => (
                        <span>{children}</span>
                      ),
                      img: () => null,
                      table: ({ children }) => (
                        <div className="overflow-x-auto">
                          <table>{children}</table>
                        </div>
                      ),
                    }}
                  >

                    {message.message}

                  </ReactMarkdown>

                </div>

              ) : (

                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">

                  {message.message}

                </p>

              )}

              <p
                className={`mt-3 text-[10px] ${
                  message.role === "user"
                    ? "text-blue-100"
                    : "text-slate-400"
                }`}
              >

                {formatTime(message.created_at)}

              </p>

            </div>

          </div>

        ))}

        {/* Pending user message */}

        {pendingQuestion && (

          <div className="flex flex-row-reverse items-start gap-3">

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">

              <User size={18} />

            </div>

            <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-blue-600 p-4 text-white">

              <p className="mb-2 text-xs font-semibold text-blue-100">
                You
              </p>

              <p className="whitespace-pre-wrap break-words text-sm">
                {pendingQuestion}
              </p>

            </div>

          </div>

        )}

        {/* AI typing indicator */}

        {sending && (

          <div className="flex items-start gap-3">

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-600">

              <Sparkles size={18} />

            </div>

            <div
              role="status"
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >

              <p className="mb-3 text-xs font-semibold text-purple-600">
                MedVault AI
              </p>

              <div className="flex items-center gap-2">

                <span className="h-2 w-2 animate-bounce rounded-full bg-purple-500" />

                <span className="h-2 w-2 animate-bounce rounded-full bg-purple-500 [animation-delay:150ms]" />

                <span className="h-2 w-2 animate-bounce rounded-full bg-purple-500 [animation-delay:300ms]" />

                <span className="ml-2 text-xs text-slate-500">
                  Analysing your report...
                </span>

              </div>

            </div>

          </div>

        )}

        <div ref={bottomRef} />

      </div>

      {/* Resizable divider */}

{!composerCollapsed && (

  <div
    role="separator"
    aria-label="Resize message input panel"
    aria-orientation="horizontal"
    tabIndex={0}
    title="Drag up or down to resize"
    onPointerDown={(event) => {

      if (event.button !== 0) return;

      event.preventDefault();

      resizeStartY.current = event.clientY;

      resizeStartHeight.current =
        composerHeight;

      setIsResizing(true);

    }}
    onKeyDown={(event) => {

      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown"
      ) {

        event.preventDefault();

        setComposerHeight((previous) =>
          clampComposerHeight(
            previous +
            (event.key === "ArrowUp" ? 20 : -20)
          )
        );

      }

    }}
    className={`flex h-4 shrink-0 cursor-ns-resize touch-none items-center justify-center border-y border-purple-200 transition-colors hover:bg-purple-200 focus-visible:outline-2 focus-visible:outline-purple-600 ${
      isResizing
        ? "bg-purple-200"
        : "bg-purple-50"
    }`}
  >

    <GripHorizontal
      size={20}
      className="text-purple-500"
    />

  </div>

)}

{/* Collapse and expand controls */}

<div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-1.5">

  <span className="text-xs text-slate-500">

    {composerCollapsed
      ? "Message input hidden"
      : "Drag divider to resize"}

  </span>

  <button
    type="button"
    aria-expanded={!composerCollapsed}
    onClick={() =>
      setComposerCollapsed(
        (previous) => !previous
      )
    }
    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50"
  >

    {composerCollapsed ? (

      <>
        <ChevronUp size={16} />
        Expand input
      </>

    ) : (

      <>
        <ChevronDown size={16} />
        Collapse input
      </>

    )}

  </button>

</div>

      {/* Message composer */}

      <div
  style={{
    height: composerHeight,
    display: composerCollapsed
      ? "none"
      : undefined,
  }}
  className="max-h-[50%] shrink-0 overflow-y-auto border-t border-slate-200 bg-white px-3 py-2"
>

        {/* Suggested follow-up questions */}

        {messages.length > 0 && !busy && (

          <div className="mb-2 flex gap-2 overflow-x-auto whitespace-nowrap">

            {[
              "Explain in simpler words.",
              "What does this finding mean?",
              "What should I ask my doctor?",
            ].map((item) => (

              <button
                key={item}
                type="button"
                disabled={loading || loadFailed}
                onClick={() =>
                  selectQuestion(item)
                }
                className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-purple-300 hover:bg-purple-50 disabled:opacity-40"
              >

                {item}

              </button>

            ))}

          </div>

        )}

        {/* Fictional-data confirmation */}

        <label className="mb-2 flex cursor-pointer items-start gap-2 rounded-lg border border-purple-100 bg-purple-50 px-3 py-2">

          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy || loading || loadFailed}
            onChange={(event) =>
              setConfirmed(event.target.checked)
            }
            className="mt-0.5 h-4 w-4 shrink-0 accent-purple-600"
          />

          <span className="text-xs leading-relaxed text-purple-800">

            Fictional data only. I confirm that this report,
            chat history and question contain no real patient
            data and may be sent to Google Gemini.

          </span>

        </label>

        {/* Input form */}

        <form onSubmit={handleSend}>

          <div className="flex items-end gap-3">

            <textarea
              ref={inputRef}
              value={question}
              onChange={(event) =>
                setQuestion(event.target.value)
              }
              onKeyDown={(event) => {

                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {

                  event.preventDefault();

                  event.currentTarget.form?.requestSubmit();

                }

              }}
              disabled={busy || loading || loadFailed}
              placeholder="Ask a question about your report..."
              aria-label="Question about your report"
              rows={1}
              maxLength={2000}
              className="min-w-0 flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={
                !question.trim() ||
                !confirmed ||
                busy ||
                loading ||
                loadFailed
              }
              aria-label="Send question"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-600 text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-40"
            >

              {sending ? (

                <RefreshCw
                  size={20}
                  className="animate-spin"
                />

              ) : (

                <Send size={20} />

              )}

            </button>

          </div>

          <div className="mt-1 flex justify-between text-[10px] text-slate-400">

            <span>Enter to send · Shift+Enter for new line</span>

            <span>{question.length}/2000</span>

          </div>

        </form>

        {/* Medical disclaimer */}

        <div className="mt-3 flex items-start gap-2">

          <ShieldAlert
            size={15}
            className="shrink-0 text-amber-600"
          />

          <div>

            <p className="text-[11px] leading-relaxed text-slate-500">

              {disclaimer} For urgent symptoms,
              seek immediate medical assistance.

            </p>

            {model && (

              <p className="mt-1 text-[10px] text-slate-400">
                Powered by {model}
              </p>

            )}

          </div>

        </div>

      </div>

    </div>

  );

}

export default AIReportChat;
