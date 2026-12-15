import { useId, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { Bold, Italic, List, ListOrdered, Redo2, SeparatorHorizontal, Table as TableIcon, Underline, Undo2 } from 'lucide-react';
import { Button } from '../../../../ui/Button';
import { IconButton } from '../../../../ui/IconButton';
import { Input } from '../../../../ui/Input';
import { Select } from '../../../../ui/Select';
import { CARD_RADIUS, CONTROL_BORDER } from '../../../../ui/controlStyles';
import { cn } from '../../../../../lib/utils';
import type { TemplateFieldInfo, TemplateText } from '../../../../../types/workTemplates';
import { ALIGNS, SHEET, STYLES } from '../templateLook';
import { templateExtensions } from './extensions';
import { fromEditor, toEditor } from './templateJson';

/**
 * The editor of a template (core spec 2026-12-10 §4): six paragraph styles, bold, italic, underline, alignment, lists,
 * simple tables, a page break, fields and questions. What it does not do is said on the page that holds it. Loaded only
 * when it opens. `onChange` gives the core's tree, never the editor's own.
 */
export default function TemplateEditor({ initial, fields, label, onChange }: { initial: TemplateText; fields: readonly TemplateFieldInfo[]; label: string; onChange: (text: TemplateText) => void }) {
  const [start] = useState(() => ({ content: toEditor(initial), extensions: templateExtensions(fields) }));
  const editor = useEditor({
    extensions: start.extensions,
    content: start.content,
    // No style element in the page: the classes are the app's.
    injectCSS: false,
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, lang: 'it', class: 'min-h-[50vh] whitespace-pre-wrap break-words p-6 outline-none sm:p-10' } },
    onUpdate: ({ editor: now }) => onChange(fromEditor(now.getJSON())),
  });
  if (!editor) return null;
  return (
    <div className={cn('grid', CARD_RADIUS, CONTROL_BORDER)}>
      <Toolbar editor={editor} fields={fields} />
      <EditorContent editor={editor} className={cn('max-h-[70vh] overflow-y-auto rounded-b-lg', SHEET)} />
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
  const toggle = (name: string, active: boolean, icon: React.ReactNode, action: () => void) => (
    <IconButton type="button" aria-label={name} title={name} aria-pressed={active} icon={icon} onClick={action} className={active ? 'bg-ink-200 dark:bg-ink-700' : undefined} />
  );
  const insertAsk = () => {
    const words = ask?.label.trim();
    if (!words) return;
    run().insertContent({ type: 'ask', attrs: { label: words, long: ask?.long === true } }).run();
    setAsk(null);
  };
  return (
    <div role="toolbar" aria-label="Formato" className="grid gap-2 border-b border-slate-200 p-2 dark:border-slate-800">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-44"><Select aria-label="Stile del paragrafo" value={now.style} onChange={(e) => run().updateAttributes('paragraph', { style: e.target.value }).run()}>{STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></div>
        <div className="w-40"><Select aria-label="Allineamento" value={now.align} onChange={(e) => run().updateAttributes('paragraph', { align: e.target.value || null }).run()}><option value="">Dello stile</option>{ALIGNS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></div>
        <div className="flex flex-wrap">
          {toggle('Grassetto', now.bold, <Bold aria-hidden />, () => run().toggleBold().run())}
          {toggle('Corsivo', now.italic, <Italic aria-hidden />, () => run().toggleItalic().run())}
          {toggle('Sottolineato', now.underline, <Underline aria-hidden />, () => run().toggleUnderline().run())}
          {toggle('Elenco puntato', now.bullets, <List aria-hidden />, () => run().toggleBulletList().run())}
          {toggle('Elenco numerato', now.numbers, <ListOrdered aria-hidden />, () => run().toggleOrderedList().run())}
          <IconButton type="button" aria-label="Inserisci una tabella" title="Inserisci una tabella" disabled={now.table} icon={<TableIcon aria-hidden />} onClick={() => run().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run()} />
          <IconButton type="button" aria-label="Nuova pagina" title="Nuova pagina" disabled={now.table} icon={<SeparatorHorizontal aria-hidden />} onClick={() => run().insertContent({ type: 'pageBreak' }).run()} />
          <IconButton type="button" aria-label="Annulla l’ultima modifica" title="Annulla" disabled={!now.undo} icon={<Undo2 aria-hidden />} onClick={() => run().undo().run()} />
          <IconButton type="button" aria-label="Ripeti la modifica" title="Ripeti" disabled={!now.redo} icon={<Redo2 aria-hidden />} onClick={() => run().redo().run()} />
        </div>
      </div>
      {now.table && (
        <div className="flex flex-wrap gap-1">
          <Button type="button" size="sm" variant="quiet" onClick={() => run().addRowAfter().run()}>Aggiungi una riga</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().addColumnAfter().run()}>Aggiungi una colonna</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().deleteRow().run()}>Togli la riga</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().deleteColumn().run()}>Togli la colonna</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().toggleHeaderRow().run()}>Riga di intestazione</Button>
          <Button type="button" size="sm" variant="quiet" onClick={() => run().deleteTable().run()}>Togli la tabella</Button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-64">
          {/* Always on its first line: choosing one puts it in the text. */}
          <Select aria-label="Inserisci un campo" value="" onChange={(e) => run().insertContent({ type: 'field', attrs: { name: e.target.value } }).run()}>
            <option value="">Inserisci un campo…</option>
            {groups.map((group) => <optgroup key={group} label={group}>{fields.filter((field) => field.group === group).map((field) => <option key={field.name} value={field.name}>{field.label}</option>)}</optgroup>)}
          </Select>
        </div>
        <Button type="button" variant="secondary" aria-expanded={ask !== null} onClick={() => setAsk(ask ? null : { label: '', long: false })}>Inserisci una domanda</Button>
      </div>
      {ask && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Input id={asking} label="Che cosa chiedere a chi usa il modello" maxLength={80} value={ask.label} onChange={(e) => setAsk({ ...ask, label: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); insertAsk(); } }} />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={ask.long} onChange={(e) => setAsk({ ...ask, long: e.target.checked })} /> Risposta di più righe</label>
          <Button type="button" disabled={!ask.label.trim()} onClick={insertAsk}>Inserisci</Button>
        </div>
      )}
    </div>
  );
}
