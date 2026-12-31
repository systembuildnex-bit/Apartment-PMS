import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { WhatsAppTemplate, WhatsAppTemplateCategory } from '../types/erp';
import { generateId } from '../utils/format';
import {
  buildSamplePreview,
  createDefaultWhatsAppTemplates,
  resolveWhatsAppTemplates,
  WA_TEMPLATE_CATEGORY_META,
  WA_TEMPLATE_VARIABLES,
} from '../utils/whatsappTemplates';

interface WhatsAppTemplatesModalProps {
  open: boolean;
  templates?: WhatsAppTemplate[];
  companyName: string;
  onSave: (nextTemplates: WhatsAppTemplate[]) => void;
  onClose: () => void;
}

const CATEGORIES: WhatsAppTemplateCategory[] = ['rent_notice', 'receipt', 'maintenance_update'];

export function WhatsAppTemplatesModal({
  open,
  templates,
  companyName,
  onSave,
  onClose,
}: WhatsAppTemplatesModalProps) {
  const [draftList, setDraftList] = useState<WhatsAppTemplate[]>(() =>
    resolveWhatsAppTemplates(templates)
  );
  const [activeCategory, setActiveCategory] = useState<WhatsAppTemplateCategory>('rent_notice');
  const [selectedId, setSelectedId] = useState<string>(() => {
    const initial = resolveWhatsAppTemplates(templates).filter((t) => t.category === 'rent_notice');
    return (initial.find((t) => t.isDefault) || initial[0])?.id || '';
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  if (!open) return null;

  const categoryItems = draftList.filter((t) => t.category === activeCategory);
  const selectedTemplate =
    categoryItems.find((t) => t.id === selectedId) || categoryItems[0] || null;

  const switchCategory = (cat: WhatsAppTemplateCategory) => {
    setActiveCategory(cat);
    setErrorMsg(null);
    const items = draftList.filter((t) => t.category === cat);
    setSelectedId((items.find((t) => t.isDefault) || items[0])?.id || '');
  };

  const updateSelected = (patch: Partial<WhatsAppTemplate>) => {
    if (!selectedTemplate) return;
    setErrorMsg(null);
    setDraftList((prev) =>
      prev.map((item) =>
        item.id === selectedTemplate.id
          ? { ...item, ...patch, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleAddTemplate = () => {
    const next: WhatsAppTemplate = {
      id: generateId('WAT'),
      category: activeCategory,
      name: `Custom ${WA_TEMPLATE_CATEGORY_META[activeCategory].shortLabel} Template`,
      metaTemplateName: '',
      languageCode: 'en_US',
      body: selectedTemplate?.body || `Hello {{tenantName}},\n`,
      isDefault: categoryItems.length === 0,
      updatedAt: new Date().toISOString(),
    };
    setDraftList((prev) => [...prev, next]);
    setSelectedId(next.id);
    setErrorMsg(null);
  };

  const handleDuplicateTemplate = (tpl: WhatsAppTemplate) => {
    const copy: WhatsAppTemplate = {
      ...tpl,
      id: generateId('WAT'),
      name: `${tpl.name} (Copy)`,
      isDefault: false,
      updatedAt: new Date().toISOString(),
    };
    setDraftList((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const handleSetDefault = (tpl: WhatsAppTemplate) => {
    setDraftList((prev) =>
      prev.map((item) =>
        item.category === tpl.category
          ? { ...item, isDefault: item.id === tpl.id, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleDeleteTemplate = (tpl: WhatsAppTemplate) => {
    if (categoryItems.length <= 1) {
      setErrorMsg('At least one template is required for each category.');
      return;
    }
    const remaining = draftList.filter((item) => item.id !== tpl.id);
    const sameCat = remaining.filter((item) => item.category === tpl.category);
    if (tpl.isDefault && sameCat.length > 0) {
      sameCat[0] = { ...sameCat[0], isDefault: true };
    }
    const normalized = remaining.map((item) =>
      sameCat.find((s) => s.id === item.id) || item
    );
    setDraftList(normalized);
    setSelectedId(sameCat[0]?.id || '');
    setErrorMsg(null);
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultWhatsAppTemplates();
    setDraftList(defaults);
    const first = defaults.find((d) => d.category === activeCategory);
    setSelectedId(first?.id || '');
    setErrorMsg(null);
  };

  const insertToken = (token: string) => {
    if (!selectedTemplate) return;
    const el = textareaRef.current;
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const nextBody =
        selectedTemplate.body.slice(0, start) + token + selectedTemplate.body.slice(end);
      updateSelected({ body: nextBody.slice(0, 4096) });
      requestAnimationFrame(() => {
        el.focus();
        const cursor = start + token.length;
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      updateSelected({ body: `${selectedTemplate.body}${token}`.slice(0, 4096) });
    }
  };

  const handleSaveAll = () => {
    for (const tpl of draftList) {
      if (!tpl.name.trim()) {
        setErrorMsg('Every template must have a display name.');
        setActiveCategory(tpl.category);
        setSelectedId(tpl.id);
        return;
      }
      if (!tpl.body.trim()) {
        setErrorMsg(`Template "${tpl.name}" cannot have an empty message body.`);
        setActiveCategory(tpl.category);
        setSelectedId(tpl.id);
        return;
      }
      const metaName = (tpl.metaTemplateName || '').trim();
      if (metaName && !/^[a-z0-9_]{1,128}$/.test(metaName)) {
        setErrorMsg(
          `Meta template name "${metaName}" must use only lowercase letters, numbers, and underscores.`
        );
        setActiveCategory(tpl.category);
        setSelectedId(tpl.id);
        return;
      }
    }
    onSave(draftList);
    onClose();
  };

  const previewText = selectedTemplate
    ? buildSamplePreview(selectedTemplate.category, selectedTemplate.body, companyName)
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
              <MessageCircle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                WhatsApp Message Templates
              </h3>
              <p className="text-xs text-slate-500">
                Customize messages sent for rent notices, receipts, and maintenance updates.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-2.5">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
            {CATEGORIES.map((cat) => {
              const count = draftList.filter((t) => t.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => switchCategory(cat)}
                  className={`rounded-md px-3 py-1.5 transition-colors whitespace-nowrap ${
                    activeCategory === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {WA_TEMPLATE_CATEGORY_META[cat].shortLabel} ({count})
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-slate-500">
            {WA_TEMPLATE_CATEGORY_META[activeCategory].description}
          </span>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left: Template list */}
          <div className="border-b border-slate-200 p-4 lg:col-span-4 lg:border-b-0 lg:border-r space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {WA_TEMPLATE_CATEGORY_META[activeCategory].label}
              </span>
              <button
                type="button"
                onClick={handleAddTemplate}
                className="inline-flex items-center gap-1 rounded-md bg-[#0F2342] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#163059]"
              >
                <Plus className="h-3 w-3" /> New
              </button>
            </div>

            <div className="space-y-2">
              {categoryItems.map((tpl) => {
                const isSelected = selectedTemplate?.id === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      setSelectedId(tpl.id);
                      setErrorMsg(null);
                    }}
                    className={`cursor-pointer rounded-lg border p-3 text-xs transition-all ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/50 ring-1 ring-teal-500/30'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 font-semibold text-slate-900 truncate">
                        {tpl.name}
                      </div>
                      {tpl.isDefault && (
                        <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                          <CheckCircle2 className="h-2.5 w-2.5" /> Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-slate-500 whitespace-pre-line">
                      {tpl.body}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 border-t border-slate-100 pt-2">
                      {!tpl.isDefault && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetDefault(tpl);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Star className="h-2.5 w-2.5" /> Set Active
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateTemplate(tpl);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50"
                        title="Duplicate template"
                      >
                        <Copy className="h-2.5 w-2.5" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTemplate(tpl);
                        }}
                        disabled={categoryItems.length <= 1}
                        className="ml-auto rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                        title="Delete template"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Editor & Live Preview */}
          <div className="p-5 lg:col-span-8 space-y-4">
            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            {selectedTemplate && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <label className="space-y-1 sm:col-span-5">
                    <span className="text-xs font-medium text-slate-700">Template Name *</span>
                    <input
                      value={selectedTemplate.name}
                      onChange={(e) => updateSelected({ name: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-4">
                    <span className="text-xs font-medium text-slate-700">
                      Meta Template ID (Optional)
                    </span>
                    <input
                      value={selectedTemplate.metaTemplateName || ''}
                      onChange={(e) => updateSelected({ metaTemplateName: e.target.value })}
                      placeholder="e.g. rent_due_reminder"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-3">
                    <span className="text-xs font-medium text-slate-700">Language</span>
                    <select
                      value={selectedTemplate.languageCode}
                      onChange={(e) => updateSelected({ languageCode: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="en_US">English (en_US)</option>
                      <option value="en">English (en)</option>
                      <option value="bn">বাংলা (bn)</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">Insert Dynamic Placeholder</span>
                    <span className="text-[11px] text-slate-400">
                      Click to insert at cursor
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WA_TEMPLATE_VARIABLES[activeCategory].map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() => insertToken(v.token)}
                        title={`Sample: ${v.sample}`}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                      >
                        {v.token}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">Message Body *</span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {selectedTemplate.body.length} / 4096
                    </span>
                  </div>
                  <textarea
                    ref={textareaRef}
                    rows={7}
                    maxLength={4096}
                    value={selectedTemplate.body}
                    onChange={(e) => updateSelected({ body: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-xs leading-relaxed focus:border-teal-600 focus:outline-none"
                  />
                </label>

                <div className="rounded-xl border border-emerald-200/80 bg-[#ECFDF5]/60 p-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                    <span>Live WhatsApp Preview (Sample Data)</span>
                    <span className="font-mono normal-case text-teal-700">
                      {selectedTemplate.languageCode}
                    </span>
                  </div>
                  <div className="max-w-lg rounded-xl rounded-tl-sm border border-emerald-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-800 shadow-sm whitespace-pre-wrap">
                    {previewText}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="text-[11px] text-slate-500">
            Active templates apply automatically to WhatsApp reminders, receipts, and maintenance alerts.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Save className="h-3.5 w-3.5" /> Save Templates
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
