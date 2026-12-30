import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "./ui";

const SAVE_DELAY_MS = 800;
const CLIP_HEIGHT_PX = 460;

/** Click-to-edit plain text. Saves on Enter or when focus leaves; Escape or an empty value puts the old text back. */
export function EditableText({ value, label, onSave }: { value: string; label: string; onSave: (value: string) => Promise<unknown> }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [failed, setFailed] = useState(false);

  const restore = () => {
    if (ref.current) ref.current.textContent = value;
  };
  useLayoutEffect(() => {
    if (document.activeElement !== ref.current) restore();
  }, [value]);

  const save = async () => {
    const text = ref.current?.textContent?.trim() ?? "";
    if (!text || text === value) return restore();
    try {
      await onSave(text);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") restore();
    if (e.key === "Escape" || (e.key === "Enter" && !e.nativeEvent.isComposing)) {
      e.preventDefault();
      ref.current?.blur();
    }
  };

  return (
    <>
      <span ref={ref} className="editable" role="textbox" aria-label={label} contentEditable="plaintext-only" tabIndex={0}
        onKeyDown={onKeyDown} onBlur={() => void save()} />
      {failed && <small role="alert" className="error">Not saved. Try again.</small>}
    </>
  );
}

const extensions = (placeholder: string) => [
  StarterKit.configure({ underline: false, link: { openOnClick: false } }),
  TableKit,
  TaskList,
  TaskItem.configure({ nested: true }),
  Image,
  Markdown,
  Placeholder.configure({ placeholder }),
];

type SaveState = "" | "Saving…" | "Saved" | "Not saved. Keep typing to try again.";

/** Rich text over a markdown string. Saves shortly after typing stops, on blur and on unmount. */
export function EditableMarkdown(props: { value: string; label: string; placeholder: string; onSave: (value: string) => Promise<unknown> }) {
  const { value, label, placeholder } = props;
  const latest = useRef(props);
  latest.current = props;
  const saved = useRef(value);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [state, setState] = useState<SaveState>("");
  const [expanded, setExpanded] = useState(false);

  const flush = async () => {
    clearTimeout(timer.current);
    const markdown = pending.current;
    if (markdown === null) return;
    pending.current = null;
    saved.current = markdown;
    setState("Saving…");
    try {
      await latest.current.onSave(markdown);
      setState("Saved");
    } catch {
      pending.current ??= markdown;
      setState("Not saved. Keep typing to try again.");
    }
  };

  const editor = useEditor({
    extensions: extensions(placeholder),
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: { class: "prose", role: "textbox", "aria-multiline": "true", "aria-label": label },
      handleClick: (_view, _pos, event) => {
        const link = (event.target as HTMLElement).closest("a");
        if (!link || !(event.metaKey || event.ctrlKey)) return false;
        open(link.href, "_blank", "noopener");
        return true;
      },
    },
    onFocus: () => setExpanded(true),
    onUpdate: ({ editor }) => {
      pending.current = editor.getMarkdown();
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    onBlur: ({ editor }) => {
      if (pending.current !== null) void flush();
      else loadRemote(editor);
    },
  });

  const loadRemote = (editor: Editor) => {
    const { value } = latest.current;
    if (value === saved.current || pending.current !== null || editor.isFocused) return;
    saved.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  };
  useEffect(() => loadRemote(editor), [editor, value]);
  useEffect(() => () => void flush(), []);

  return (
    <div className="tile doc">
      <Toolbar editor={editor} state={state} />
      <Clip expanded={expanded} onToggle={setExpanded}>
        <EditorContent editor={editor} />
      </Clip>
    </div>
  );
}

function Clip({ expanded, onToggle, children }: { expanded: boolean; onToggle: (expanded: boolean) => void; children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);
  useLayoutEffect(() => {
    const box = content.current!;
    const observer = new ResizeObserver(() => setTall(box.scrollHeight > CLIP_HEIGHT_PX));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div className={tall && !expanded ? "clip" : ""} style={tall && !expanded ? { maxHeight: CLIP_HEIGHT_PX } : undefined}><div ref={content}>{children}</div></div>
      {tall && <button className="quiet" onClick={() => onToggle(!expanded)}>{expanded ? "Show less" : "Show everything"}</button>}
    </>
  );
}

const TOOLS: { label: string; icon: string; active: (e: Editor) => boolean; run: (e: Editor) => void }[] = [
  { label: "Bold", icon: "M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8", active: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Italic", icon: "M19 4h-9M14 20H5M15 4 9 20", active: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { label: "Heading", icon: "M6 12h12M6 20V4M18 20V4", active: (e) => e.isActive("heading"), run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { label: "Bulleted list", icon: "M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13", active: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: "Numbered list", icon: "M11 5h10M11 12h10M11 19h10M4 4h1v5M4 9h2M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02", active: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
  { label: "Checklist", icon: "M13 5h8M13 12h8M13 19h8m-18-2 2 2 4-4M3 7l2 2 4-4", active: (e) => e.isActive("taskList"), run: (e) => e.chain().focus().toggleTaskList().run() },
];

function Toolbar({ editor, state }: { editor: Editor; state: SaveState }) {
  const active = useEditorState({ editor, selector: ({ editor }) => TOOLS.map((tool) => editor.isFocused && tool.active(editor)) });
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {TOOLS.map((tool, i) => (
        <IconButton key={tool.label} label={tool.label} icon={tool.icon} aria-pressed={active[i]}
          onMouseDown={(e) => e.preventDefault()} onClick={() => tool.run(editor)} />
      ))}
      <span role="status">{state}</span>
    </div>
  );
}
