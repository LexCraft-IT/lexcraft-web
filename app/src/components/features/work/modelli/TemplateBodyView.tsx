import { Fragment } from 'react';
import { cn } from '../../../../lib/utils';
import type { TemplateFieldInfo, TemplateInline, TemplateList, TemplateParagraph, TemplateText } from '../../../../types/workTemplates';
import { PARAGRAPH_CLASS, SHEET } from './templateLook';

const GAP = 'bg-yellow-200 px-0.5';

/** A template's text to read, with what is still a field or a question marked as the document will mark it. No editor. */
export function TemplateBodyView({ body, fields, label }: { body: TemplateText; fields: readonly TemplateFieldInfo[]; label: string }) {
  const nameOf = (name: string) => fields.find((field) => field.name === name)?.label ?? name;
  const inline = (node: TemplateInline, key: number) => {
    if (node.type === 'break') return <br key={key} />;
    const marks = node.marks ?? [];
    const look = cn(marks.includes('bold') && 'font-bold', marks.includes('italic') && 'italic', marks.includes('underline') && 'underline');
    if (node.type === 'text') return look ? <span key={key} className={look}>{node.text}</span> : <Fragment key={key}>{node.text}</Fragment>;
    return <mark key={key} className={cn(GAP, look)}>[manca: {node.type === 'field' ? nameOf(node.name) : node.label}]</mark>;
  };
  const paragraph = (p: TemplateParagraph, key: number) => <p key={key} className={PARAGRAPH_CLASS[p.style]} style={p.align ? { textAlign: p.align } : undefined}>{p.content.map(inline)}</p>;
  const list = (l: TemplateList, key: number) => {
    const Tag = l.ordered ? 'ol' : 'ul';
    return <Tag key={key} className={cn('my-2 pl-6', l.ordered ? 'list-decimal' : 'list-disc')}>{l.items.map((item, at) => <li key={at}>{item.content.map((block, i) => (block.type === 'list' ? list(block, i) : paragraph(block, i)))}</li>)}</Tag>;
  };
  return (
    // The whole sheet scrolls: reached with the keyboard too.
    <div role="region" aria-label={label} tabIndex={0} className={cn('max-h-[60vh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-300 p-6 sm:p-10', SHEET)}>
      {body.content.map((block, key) => {
        if (block.type === 'paragraph') return paragraph(block, key);
        if (block.type === 'list') return list(block, key);
        if (block.type === 'pageBreak') return <hr key={key} className="my-4 border-dashed border-slate-400" />;
        return (
          <table key={key} className="my-3 w-full table-fixed border-collapse">
            <tbody>{block.rows.map((row, at) => <tr key={at}>{row.map((cell, i) => {
              const Cell = at === 0 && block.headerRow ? 'th' : 'td';
              return <Cell key={i} className="border border-slate-400 p-2 text-left align-top">{cell.map(paragraph)}</Cell>;
            })}</tr>)}</tbody>
          </table>
        );
      })}
    </div>
  );
}
