"use client";

import { Extension, type ChainedCommands, type Editor, type Range } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import { PluginKey } from "@tiptap/pm/state";
import { EditorContent, ReactRenderer, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from "@tiptap/suggestion";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Doc } from "@/painel/types";

// A Notion-like notepad for tasks, clients and proposals: type "/" for a menu of blocks (headings, lists,
// to-dos…), or the usual Markdown shortcuts ("# ", "- ", "[ ] ", "> ", "---"). Saves itself a moment
// after typing stops, and on the way out.

type Command = {
  title: string;
  hint: string;
  icon: string;
  // Extra words the "/" search matches, without accents.
  keys: string;
  run: (chain: ChainedCommands) => void;
};

const COMMANDS: Command[] = [
  { title: "Texto", hint: "Parágrafo comum", icon: "Aa", keys: "paragrafo text", run: (c) => c.setParagraph().run() },
  { title: "Título 1", hint: "Seção grande", icon: "H1", keys: "titulo heading h1", run: (c) => c.setHeading({ level: 1 }).run() },
  { title: "Título 2", hint: "Seção média", icon: "H2", keys: "titulo heading h2", run: (c) => c.setHeading({ level: 2 }).run() },
  { title: "Título 3", hint: "Seção pequena", icon: "H3", keys: "titulo heading h3", run: (c) => c.setHeading({ level: 3 }).run() },
  { title: "Lista de tarefas", hint: "Itens para marcar", icon: "☐", keys: "todo checklist check tarefa", run: (c) => c.toggleTaskList().run() },
  { title: "Lista", hint: "Itens com marcador", icon: "•", keys: "bullet marcador", run: (c) => c.toggleBulletList().run() },
  { title: "Lista numerada", hint: "Itens em ordem", icon: "1.", keys: "numero ordered", run: (c) => c.toggleOrderedList().run() },
  { title: "Citação", hint: "Trecho em destaque", icon: "“", keys: "citacao quote", run: (c) => c.toggleBlockquote().run() },
  { title: "Código", hint: "Bloco de código", icon: "</>", keys: "codigo code", run: (c) => c.toggleCodeBlock().run() },
  { title: "Divisor", hint: "Linha separando partes", icon: "—", keys: "divisor linha hr separador", run: (c) => c.setHorizontalRule().run() },
];

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const match = (query: string) => {
  const q = plain(query);
  return COMMANDS.filter((command) => plain(`${command.title} ${command.keys}`).includes(q));
};

// ——— The "/" menu

type MenuProps = SuggestionProps<Command, Command>;
type MenuHandle = { onKeyDown: (props: SuggestionKeyDownProps) => boolean };

const SlashMenu = forwardRef<MenuHandle, MenuProps>(function SlashMenu({ items, command }, ref) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const [lastItems, setLastItems] = useState(items);
  if (items !== lastItems) {
    setLastItems(items);
    setActive(0);
  }

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === "ArrowDown") {
        setActive((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === "ArrowUp") {
        setActive((i) => (i - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        command(items[active]);
        return true;
      }
      return false;
    },
  }));

  if (!items.length) {
    return <div className="rounded-[12px] bg-[var(--hover)] px-3 py-2 text-[13px] text-[var(--ink-faint)]">Nada com esse nome</div>;
  }
  return (
    <div ref={list} role="listbox" className="no-bar max-h-[320px] w-[270px] overflow-y-auto rounded-[14px] bg-[var(--raised)] p-1 shadow-[0_12px_40px_rgba(0,0,0,0.16)] ring-1 ring-[var(--line)]">
      <p className="px-2.5 pb-2 pt-2 text-[12px] font-medium text-[var(--ink-faint)]">Blocos</p>
      {items.map((item, i) => (
        <button
          key={item.title}
          type="button"
          role="option"
          aria-selected={i === active}
          data-index={i}
          onMouseEnter={() => setActive(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            command(item);
          }}
          className={`flex w-full items-center gap-2.5 rounded-[9px] px-2 py-1.5 text-left ${i === active ? "bg-[var(--hover)]" : ""}`}
        >
          <span className="flex size-8 flex-none items-center justify-center rounded-[8px] bg-[var(--panel)] text-[12px] tabular-nums text-[var(--ink-soft)]">
            {item.icon}
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] leading-tight">{item.title}</span>
            <span className="block text-[12px] leading-tight text-[var(--ink-faint)]">{item.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
});

// Below the caret, or above it when there's no room underneath.
function place(element: HTMLElement, rect: DOMRect | null | undefined) {
  if (!rect) return;
  const { offsetWidth: width, offsetHeight: height } = element;
  const below = rect.bottom + 6;
  const top = below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below;
  element.style.top = `${top}px`;
  element.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
}

const SlashCommands = Extension.create({
  name: "slashCommands",
  addProseMirrorPlugins() {
    return [
      Suggestion<Command, Command>({
        editor: this.editor,
        char: "/",
        pluginKey: new PluginKey("slashCommands"),
        items: ({ query }) => match(query),
        command: ({ editor, range, props }: { editor: Editor; range: Range; props: Command }) =>
          props.run(editor.chain().focus().deleteRange(range)),
        render: () => {
          let menu: ReactRenderer<MenuHandle, MenuProps> | null = null;
          const close = () => {
            menu?.element.remove();
            menu?.destroy();
            menu = null;
          };
          return {
            onStart: (props) => {
              menu = new ReactRenderer(SlashMenu, { props, editor: props.editor });
              Object.assign(menu.element.style, { position: "fixed", zIndex: "80" });
              document.body.appendChild(menu.element);
              requestAnimationFrame(() => menu && place(menu.element, props.clientRect?.()));
            },
            onUpdate: (props) => {
              menu?.updateProps(props);
              requestAnimationFrame(() => menu && place(menu.element, props.clientRect?.()));
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                close();
                return true;
              }
              return menu?.ref?.onKeyDown(props) ?? false;
            },
            onExit: close,
          };
        },
      }),
    ];
  },
});

// ——— The editor

type NoteEditorProps = {
  value: Doc | null;
  onChange: (doc: Doc | null) => void;
  placeholder?: string;
  // A handle to focus the note from outside (Enter in the title moves here).
  editorRef?: React.RefObject<Editor | null>;
};

const SAVE_AFTER_MS = 700;

export default function NoteEditor({ value, onChange, placeholder = "Escreva, ou digite / para blocos…", editorRef }: NoteEditorProps) {
  const save = useRef(onChange);
  useEffect(() => {
    save.current = onChange;
  }, [onChange]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<(() => void) | null>(null);

  const editor = useEditor({
    // Rendered on the client only: Next would otherwise render it twice and warn about a mismatch.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: true, autolink: true, defaultProtocol: "https" },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder, showOnlyCurrent: true }),
      SlashCommands,
    ],
    content: value ?? "",
    editorProps: { attributes: { class: "note-body" } },
    onUpdate: ({ editor }) => {
      const flush = () => {
        timer.current = null;
        pending.current = null;
        save.current(editor.isEmpty ? null : (editor.getJSON() as Doc));
      };
      pending.current = flush;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_AFTER_MS);
    },
  });

  useEffect(() => {
    if (editorRef) editorRef.current = editor;
  }, [editor, editorRef]);

  // Closing the modal or leaving the page doesn't lose the last few words.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      pending.current?.();
    },
    [],
  );

  return <EditorContent editor={editor} className="note" />;
}
