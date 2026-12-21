import { useId, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { Bold, Italic, List, ListOrdered, MessageCircleQuestion, Redo2, SeparatorHorizontal, Table as TableIcon, Underline, Undo2 } from 'lucide-react';
import { Button } from '../../../../ui/Button';
import { Input } from '../../../../ui/Input';
import { Select } from '../../../../ui/Select';
import type { MenuItem } from '../../../../ui/MenuButton';
import { cn } from '../../../../../lib/utils';
import type { TemplateFieldInfo, TemplateText } from '../../../../../types/workTemplates';
import { EditorBar, type EditorBarItem } from '../../editor/EditorBar';
import { EDITOR_TABLE, EDITOR_WINDOW, SHEET } from '../../editor/sheet';
import { ALIGNS, STYLES } from '../templateLook';
import { templateExtensions } from './extensions';
import { fromEditor, toEditor } from './templateJson';

/**
 * The editor of a template (core spec 2026-12-10 §4): six paragraph styles, bold, italic, underline, alignment, lists,
 * simple tables, a page break, fields and questions. What it does not do is said on the page that holds it. Loaded only
 * when it opens. `onChange` gives the core's tree, never the editor's own.
 *
 * Its look is the editor's (rifinitura 2, R11): a white sheet on its table, in the dark theme too, and the short bar —
 * the style, the letter's marks, a field and a question in view, the rest behind «⋯».
 */
export default function TemplateEditor({ initial, fields, label, onChange }: { initial: TemplateText; fields: readonly TemplateFieldInfo[]; label: string; onChange: (text: TemplateText) => void }) {
  const [start] = useState(() => ({ content: toEditor(initial), extensions: templateExtensions(fields) }));
  const editor = useEditor({
    extensions: start.extensions,
    content: start.content,
    // No style element in the page: the classes are the app's.
    injectCSS: false,
    // The sheet is the text's own box: a click anywhere on the paper writes.
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, lang: 'it', class: cn(SHEET, 'min-h-[50vh] whitespace-pre-wrap break-words') } },
    onUpdate: ({ editor: now }) => onChange(fromEditor(now.getJSON())),
  });
  if (!editor) return null;
  return (
    <div className={cn(EDITOR_WINDOW, 'max-h-[80vh]')}>
      <Toolbar editor={editor} fields={fields} />
      <EditorContent editor={editor} className={EDITOR_TABLE} />
    </div>
  );
}

function Toolbar({ editor, fields }: { editor: Editor; fields: readonly TemplateFieldInfo[] }) {
  const asking = useId();
  const [ask, setAsk] = useState<{ label: string; long: boolean } | null>(null);
  const now = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), bullets: e.isActive('bulletList'), numbers: e.isActive('orderedList'), table: e.isActive('table'),
      style: String(e.getAttributes('paragraph').style ?? 'text'), align: String(e.getAttributes('paragraph').align ?? ''), undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const groups = [...new Set(fields.map((field) => field.group))];
  const insertAsk = () => {
    const words = ask?.label.trim();
    if (!words) return;
    run().insertContent({ type: 'ask', attrs: { label: words, long: ask?.long === true } }).run();
    setAsk(null);
  };
  const commands: EditorBarItem[] = [
    { id: 'bold', label: 'Grassetto', icon: Bold, pressed: now.bold, onRun: () => run().toggleBold().run() },
    { id: 'italic', label: 'Corsivo', icon: Italic, pressed: now.italic, onRun: () => run().toggleItalic().run() },
    { id: 'underline', label: 'Sottolineato', icon: Underline, pressed: now.underline, onRun: () => run().toggleUnderline().run() },
    { id: 'numbers', label: 'Elenco numerato', icon: ListOrdered, pressed: now.numbers, onRun: () => run().toggleOrderedList().run() },
    'separator',
    {
      id: 'field',
      node: (
        <div className="w-52 max-md:w-full max-md:py-1">
          {/* Always on its first line: choosing one puts it in the text. */}
          <Select size="sm" aria-label="Inserisci un campo" value="" onChange={(e) => run().insertContent({ type: 'field', attrs: { name: e.target.value } }).run()}>
            <option value="">Inserisci un campo…</option>
            {groups.map((group) => <optgroup key={group} label={group}>{fields.filter((field) => field.group === group).map((field) => <option key={field.name} value={field.name}>{field.label}</option>)}</optgroup>)}
          </Select>
        </div>
      ),
    },
    { id: 'ask', label: 'Inserisci una domanda', icon: MessageCircleQuestion, words: true, expanded: ask !== null, title: 'Una domanda a chi usa il modello: la risposta entra nel testo', onRun: () => setAsk(ask ? null : { label: '', long: false }) },
  ];
  const more: MenuItem[] = [
    // A switch, not one choice among many: its words say what it does now (a `checked` item would be a radio).
    { label: now.bullets ? 'Togli l’elenco puntato' : 'Elenco puntato', icon: List, onSelect: () => run().toggleBulletList().run() },
    { label: 'Inserisci una tabella', icon: TableIcon, disabled: now.table, onSelect: () => run().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run() },
    { label: 'Nuova pagina', icon: SeparatorHorizontal, disabled: now.table, onSelect: () => run().insertContent({ type: 'pageBreak' }).run() },
    { label: 'Dello stile', ariaLabel: 'Allineamento dello stile', separatorBefore: true, sectionHeading: 'Allineamento', checked: now.align === '', onSelect: () => run().updateAttributes('paragraph', { align: null }).run() },
    ...ALIGNS.map((align): MenuItem => ({ label: align.label, ariaLabel: `Allineamento: ${align.label.toLowerCase()}`, checked: now.align === align.id, onSelect: () => run().updateAttributes('paragraph', { align: align.id }).run() })),
    { label: 'Annulla l’ultima modifica', icon: Undo2, separatorBefore: true, disabled: !now.undo, onSelect: () => run().undo().run() },
    { label: 'Ripeti la modifica', icon: Redo2, disabled: !now.redo, onSelect: () => run().redo().run() },
  ];
  return (
    <EditorBar
      label="Formato"
      lead={(
        <div className="w-44 max-md:w-full max-md:py-1">
          <Select size="sm" aria-label="Stile del paragrafo" value={now.style} onChange={(e) => run().updateAttributes('paragraph', { style: e.target.value }).run()}>
            {STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </div>
      )}
      commands={commands}
      more={more}
    >
      {now.table && (
        <div className="flex flex-wrap gap-1 pb-1">
          <Button type="button" size="sm" variant="quiet" onClick={() => run().addRowAfter().run()}>Aggiungi una riga</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().addColumnAfter().run()}>Aggiungi una colonna</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().deleteRow().run()}>Togli la riga</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().deleteColumn().run()}>Togli la colonna</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().toggleHeaderRow().run()}>Riga di intestazione</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().deleteTable().run()}>Togli la tabella</Button>
        </div>
      )}
      {ask && (
        <div className="flex flex-wrap items-end gap-3 pb-2 pt-1">
          <div className="min-w-64 flex-1">
            <Input id={asking} label="Che cosa chiedere a chi usa il modello" maxLength={80} value={ask.label} onChange={(e) => setAsk({ ...ask, label: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); insertAsk(); } }} />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={ask.long} onChange={(e) => setAsk({ ...ask, long: e.target.checked })} /> Risposta di più righe</label>
          <Button type="button" disabled={!ask.label.trim()} onClick={insertAsk}>Inserisci</Button>
        </div>
      )}
    </EditorBar>
  );
}
