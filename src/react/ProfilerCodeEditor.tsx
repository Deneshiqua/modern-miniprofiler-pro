import clsx from "clsx";
import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { OnMount } from "@monaco-editor/react";

type MonacoEditorInstance = Parameters<OnMount>[0];

// Monaco sadece detay modali acildiginda yuklenir
const MonacoEditor = lazy(() => import("@monaco-editor/react"));

const PROFILER_MONACO_OPTIONS = {
    readOnly: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    wordWrap: "on" as const,
    automaticLayout: true,
    tabSize: 2,
    formatOnPaste: true,
    formatOnType: true,
    glyphMargin: false,
    folding: true,
    showFoldingControls: "always" as const,
    lineDecorationsWidth: 10,
    lineNumbersMinChars: 3,
    contextmenu: true,
};

const formatProfilerMonacoDocument = async (editor: MonacoEditorInstance) => {
    const model = editor.getModel();
    if (!model) return editor.getValue();

    editor.updateOptions({ readOnly: false });
    try {
        await editor.getAction("editor.action.formatDocument")?.run();

        if (model.getLanguageId() === "json") {
            try {
                const formatted = JSON.stringify(JSON.parse(model.getValue()), null, 2);
                if (formatted !== model.getValue()) {
                    model.setValue(formatted);
                }
            } catch {
                // gecersiz json, monaco formatini koru
            }
        }
    } finally {
        editor.updateOptions({ readOnly: true });
    }

    return editor.getValue();
};

const PlainViewer = ({ value }: { value: string }) => (
    <pre className="h-full overflow-auto p-3 text-[11px] leading-relaxed text-(--mpp-editor-text) whitespace-pre-wrap break-all font-(family-name:--mpp-font-code) bg-(--mpp-editor-bg)">
        {value}
    </pre>
);

// Monaco yuklenemezse (CSP / offline) duz metin gosterilir
class EditorErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        return this.state.failed ? this.props.fallback : this.props.children;
    }
}

export const ProfilerCodeEditor = ({
    value,
    language,
    path,
    heightClass = "h-64",
    useMonaco = true,
    theme = "dark",
    fontFamily,
}: {
    value: string;
    language: string;
    path: string;
    heightClass?: string;
    useMonaco?: boolean;
    theme?: "dark" | "light";
    fontFamily?: string;
}) => {
    const [displayValue, setDisplayValue] = useState(value);
    const sourceValueRef = useRef(value);

    useEffect(() => {
        sourceValueRef.current = value;
        setDisplayValue(value);
    }, [path]);

    useEffect(() => {
        if (sourceValueRef.current === value) return;
        sourceValueRef.current = value;
        setDisplayValue(value);
    }, [value]);

    const handleMount: OnMount = (editor, monaco) => {
        editor.addAction({
            id: "miniprof-format-document",
            label: "Format Document",
            keybindings: [monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF],
            contextMenuGroupId: "1_modification",
            contextMenuOrder: 1.5,
            run: async () => {
                // Ayni editor ornegi; run callback'i genel ICodeEditor tipi verdigi icin mount'taki editor kullanilir
                const formatted = await formatProfilerMonacoDocument(editor);
                setDisplayValue(formatted);
            },
        });

        editor.addAction({
            id: "miniprof-fold-all",
            label: "Fold All",
            keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Alt | monaco.KeyCode.BracketLeft],
            contextMenuGroupId: "9_folding",
            contextMenuOrder: 1,
            run: (ed) => {
                void ed.getAction("editor.foldAll")?.run();
            },
        });

        editor.addAction({
            id: "miniprof-unfold-all",
            label: "Unfold All",
            keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Alt | monaco.KeyCode.BracketRight],
            contextMenuGroupId: "9_folding",
            contextMenuOrder: 2,
            run: (ed) => {
                void ed.getAction("editor.unfoldAll")?.run();
            },
        });
    };

    const editorOptions = useMemo(
        () => (fontFamily ? { ...PROFILER_MONACO_OPTIONS, fontFamily } : PROFILER_MONACO_OPTIONS),
        [fontFamily]
    );

    const fallback = <PlainViewer value={displayValue} />;

    return (
        <div className={clsx("overflow-hidden", heightClass)}>
            {useMonaco ? (
                <EditorErrorBoundary fallback={fallback}>
                    <Suspense fallback={fallback}>
                        <MonacoEditor
                            value={displayValue}
                            language={language}
                            path={path}
                            theme={theme === "light" ? "vs" : "vs-dark"}
                            options={editorOptions}
                            loading={fallback}
                            onMount={handleMount}
                        />
                    </Suspense>
                </EditorErrorBoundary>
            ) : (
                fallback
            )}
        </div>
    );
};
