"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Droplet, X, Info, Bot, Send, MessageCircle } from "lucide-react";

const GREETING =
    "Hi! I'm the DropBuddy Assistant. Ask me about blood donation basics, preparation, or how DropBuddy works.";

const CANNED_ANSWERS: Record<string, string> = {
    "Who can donate blood?":
        "Generally, donors are healthy adults (typically 18–65 years old) meeting minimum weight and hemoglobin requirements. A quick screening at the blood center confirms eligibility.",
    "How should I prepare before donating?":
        "Drink plenty of water, eat a balanced iron-rich meal beforehand, get a good night’s sleep, and bring a valid photo ID.",
    "How often can I donate?":
        "Healthy adults can typically donate whole blood every 8 to 12 weeks (56–90 days), depending on local blood bank guidelines.",
};

const FALLBACK_ANSWER =
    "Thanks for asking! For general blood donation guidance, stay hydrated, eat well before donating, and check with your local blood bank for specific eligibility rules.";

const SUGGESTED_QUESTIONS = [
    { question: "Who can donate blood?", label: "Who can donate blood?" },
    { question: "How should I prepare before donating?", label: "How to prepare?" },
    { question: "How often can I donate?", label: "How often can I donate?" },
];

type Message = { text: string; isUser: boolean };

export function Chatbot({
    open: openProp,
    onOpenChange,
    launcher = "pill",
}: { open?: boolean; onOpenChange?: (open: boolean) => void; launcher?: "pill" | "circle" } = {}) {
    // Optional controlled mode (dashboard sidebar "Ask our assistant");
    // every other usage passes no props and stays self-managed.
    // launcher="circle" swaps the wide pill for a compact circular button (dashboard pages).
    const [internalOpen, setInternalOpen] = useState(false);
    const open = openProp ?? internalOpen;

    function setOpen(next: boolean | ((current: boolean) => boolean)) {
        const value = typeof next === "function" ? next(open) : next;
        setInternalOpen(value);
        onOpenChange?.(value);
    }

    const [messages, setMessages] = useState<Message[]>([
        { text: GREETING, isUser: false },
    ]);
    const [input, setInput] = useState("");
    const messagesRef = useRef<HTMLDivElement>(null);

    // Keep the newest message in view (reference scrolls to bottom on append)
    useEffect(() => {
        const el = messagesRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [messages]);

    function handleQuestion(question: string) {
        const trimmed = question.trim();
        if (!trimmed) return;

        setMessages((prev) => [...prev, { text: trimmed, isUser: true }]);
        const reply = CANNED_ANSWERS[trimmed] ?? FALLBACK_ANSWER;
        setTimeout(() => {
            setMessages((prev) => [...prev, { text: reply, isUser: false }]);
        }, 250);
    }

    return (
        <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 max-w-[calc(100vw-2rem)]">
            {open && (
                <motion.section
                    role="dialog"
                    aria-label="dropbuddy AI Blood Donation Assistant"
                    initial={{ opacity: 0, y: 16, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="w-[360px] sm:w-[390px] max-w-full bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden flex flex-col shadow-[0_8px_24px_rgba(11,28,48,0.08)]"
                >
                    {/* Header */}
                    <header className="px-4 py-3.5 bg-primary text-on-primary flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-on-primary/15 border border-on-primary/25 flex items-center justify-center shrink-0">
                                <Droplet
                                    className="w-4 h-4 text-on-primary"
                                    aria-hidden="true"
                                />
                            </div>
                            <div className="min-w-0">
                                <h2 className="font-title text-title-md text-on-primary leading-tight truncate">
                                    dropbuddy Assistant
                                </h2>
                                <p className="font-body text-label-sm text-on-primary-container truncate">
                                    Blood donation guide
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            aria-label="Close chat window"
                            onClick={() => setOpen(false)}
                            className="min-h-[44px] min-w-[44px] rounded-sm flex items-center justify-center text-on-primary hover:bg-on-primary/15 transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-on-primary"
                        >
                            <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </header>

                    {/* Disclaimer */}
                    <div
                        role="note"
                        aria-label="General information disclaimer"
                        className="px-4 py-2.5 bg-surface-container-low border-b border-outline-variant flex items-start gap-2"
                    >
                        <Info
                            className="w-4 h-4 text-tertiary shrink-0 mt-0.5"
                            aria-hidden="true"
                        />
                        <p className="font-body text-label-sm text-on-surface-variant text-pretty">
                            General blood donation information only—not medical
                            advice or diagnosis.
                        </p>
                    </div>

                    {/* Messages */}
                    <div
                        ref={messagesRef}
                        aria-live="polite"
                        className="p-4 flex flex-col gap-3 max-h-[260px] overflow-y-auto bg-surface"
                    >
                        {messages.map((message, i) =>
                            message.isUser ? (
                                <div key={i}
                                    className="flex justify-end">
                                    <div className="max-w-[85%] bg-primary text-on-primary rounded-lg rounded-tr-sm px-3.5 py-2.5 flex flex-col gap-1">
                                        <p className="font-body text-body-md text-on-primary text-pretty">
                                            {message.text}
                                        </p>
                                        <span className="font-body text-label-sm text-on-primary-container text-right">
                                            You • Just now
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div key={i}
                                    className="flex items-start gap-2.5 max-w-[90%]">
                                    <div className="w-7 h-7 rounded-full bg-primary-tint text-primary flex items-center justify-center shrink-0 mt-0.5">
                                        <Bot
                                            className="w-3.5 h-3.5"
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg rounded-tl-sm px-3.5 py-2.5 flex flex-col gap-1">
                                        <p className="font-body text-body-md text-on-surface text-pretty">
                                            {message.text}
                                        </p>
                                        <span className="font-body text-label-sm text-outline">
                                            dropbuddy AI • Just now
                                        </span>
                                    </div>
                                </div>
                            ),
                        )}
                    </div>

                    {/* Suggested questions */}
                    <div className="px-4 py-2.5 bg-surface-container-lowest border-t border-outline-variant flex flex-col gap-2">
                        <span className="font-label text-label-sm text-on-surface-variant">
                            Suggested questions
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {SUGGESTED_QUESTIONS.map((item) => (
                                <button
                                    key={item.question}
                                    type="button"
                                    onClick={() =>
                                        handleQuestion(item.question)
                                    }
                                    className="min-h-8 px-2.5 py-1 rounded-full border border-outline-variant bg-surface-container-low hover:bg-surface-container font-label text-label-sm text-on-surface">
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Input */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleQuestion(input);
                            setInput("");
                        }}
                        className="p-3 bg-surface-container-lowest border-t border-outline-variant flex items-center gap-2">
                        <label htmlFor="chat-input" className="sr-only">
                            Ask a blood donation question
                        </label>
                        <input
                            id="chat-input"
                            type="text"
                            placeholder="Ask about blood donation..."
                            autoComplete="off"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            className="flex-1 min-w-0 min-h-[44px] rounded border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                        <button
                            type="submit"
                            aria-label="Send message"
                            className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-1.5 shrink-0">
                            <span>Send</span>
                            <Send
                                className="w-4 h-4 shrink-0"
                                aria-hidden="true"
                            />
                        </button>
                    </form>
                </motion.section>
            )}

            {/* Launcher */}
            <motion.button
                type="button"
                aria-label="Open dropbuddy AI Assistant"
                aria-expanded={open}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.5, ease: "easeOut" }}
                onClick={() => setOpen((o) => !o)}
                className={
                    launcher === "circle"
                        ? "w-12 h-12 rounded-full bg-primary hover:bg-primary-container text-on-primary border border-primary-container flex items-center justify-center transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary"
                        : "min-h-12 px-4 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary border border-primary-container font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary"
                }>
                <MessageCircle
                    className="w-5 h-5 shrink-0"
                    aria-hidden="true"
                />
                {launcher === "pill" && <span>Ask dropbuddy AI</span>}
            </motion.button>
        </div>
    );
}
