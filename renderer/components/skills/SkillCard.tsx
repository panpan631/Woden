import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Edit3,
  EllipsisVertical,
  ExternalLink,
  FolderOpen,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { SkillDefinition, SkillProjectRecord, SkillRuntimeStatus } from "../../../shared/skills/types";
import { WodenCategoryBadge } from "../ui/woden-badge";
import { WodenCard } from "../ui/woden-card";
import { SkillCapabilityIcon } from "./skillIconSystem";
import { SkillRuntimeStatusBadge } from "./SkillRuntimeStatusBadge";

type DockLevel = "base" | "manage" | "reference" | "delete_confirm";

interface SkillCardProps {
  skill: SkillDefinition;
  project?: SkillProjectRecord | null;
  onOpen: (skill: SkillDefinition) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (skill: SkillDefinition) => void;
  onRemove?: (skill: SkillDefinition) => void;
  /** Runtime status from environment detection. */
  runtimeStatus?: { status: SkillRuntimeStatus; missing: string[] };
  /**
   * Launch callback — replaces "打开" button behavior for ready skills.
   * When provided, clicking "打开" on a ready skill calls this instead of onOpen.
   */
  onLaunch?: (skill: SkillDefinition) => void;
}

function getSafeCategory(skill: SkillDefinition): string {
  const capabilityCategory = (
    skill as SkillDefinition & { capabilityCategory?: string }
  ).capabilityCategory;
  if (!capabilityCategory) return "通用工具";

  const map: Record<string, string> = {
    view: "查看 / 分析",
    analyze: "查看 / 分析",
    convert: "转换 / 导出",
    export: "转换 / 导出",
    edit: "编辑 / 整理",
    rename: "编辑 / 整理",
    organize: "编辑 / 整理",
    delete: "删除请求",
    utility: "通用工具",
  };

  return map[capabilityCategory.toLowerCase()] ?? "通用工具";
}

function formatRelativeTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "从未使用";

  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);

  if (diffSeconds < 60) return "刚刚";
  if (diffMinutes < 60) return `${diffMinutes} 分钟前`;
  if (diffHours < 24) return `${diffHours} 小时前`;
  if (diffDays < 7) return `${diffDays} 天前`;
  if (diffWeeks < 4) return `${diffWeeks} 周前`;
  if (diffMonths < 12) return `${diffMonths} 个月前`;
  return new Date(dateStr).toLocaleDateString("zh-CN");
}

export function SkillCard({ skill, project, onOpen, isFavorite = false, onToggleFavorite, onRemove, runtimeStatus, onLaunch }: SkillCardProps) {
  const [dockLevel, setDockLevel] = useState<DockLevel | null>(null);
  const outerRef = useRef<HTMLDivElement>(null);

  const lastUsed = formatRelativeTime(project?.lastUsedAt ?? null);
  const category = getSafeCategory(skill);

  /* ── Close dock on Escape ── */
  useEffect(() => {
    if (dockLevel === null) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDockLevel(null);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [dockLevel]);

  /* ── Close dock on outside click ── */
  useEffect(() => {
    if (dockLevel === null) return;

    function handleClickOutside(e: MouseEvent) {
      if (outerRef.current && !outerRef.current.contains(e.target as Node)) {
        setDockLevel(null);
      }
    }

    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dockLevel]);

  function handleMoreClick(e: React.MouseEvent) {
    e.stopPropagation();
    // If dock is already open at any level, close it
    if (dockLevel !== null) {
      setDockLevel(null);
    } else {
      setDockLevel("base");
    }
  }

  function closeDock(e: React.MouseEvent) {
    e.stopPropagation();
    setDockLevel(null);
  }

    function handleOpen() {
    // Imported Controlled Runtime skills may be "unwired" in the old status system
    // but still have a valid runtimeExecutor. runtimeExecutor should route to
    // RuntimeLaunchPanel so execution goes through executeControlledRuntime.
    const hasRuntimeExecutor = Boolean((skill as { runtimeExecutor?: unknown }).runtimeExecutor);

    if (
      onLaunch &&
      (
        hasRuntimeExecutor ||
        (runtimeStatus && runtimeStatus.status === "ready")
      )
    ) {
      onLaunch(skill);
    } else {
      onOpen(skill);
    }
    setDockLevel(null);
  }

  function expandTo(e: React.MouseEvent, level: DockLevel) {
    e.stopPropagation();
    setDockLevel(level);
  }

  function goBackToBase(e: React.MouseEvent) {
    e.stopPropagation();
    setDockLevel("base");
  }

  function handleCardBodyClick() {
    // Clicking card body opens the default dock
    if (dockLevel === null) {
      setDockLevel("base");
    }
  }

  function handleFavoriteClick(e: React.MouseEvent) {
    e.stopPropagation();
    onToggleFavorite?.(skill);
  }

  function handleDeleteAction(e: React.MouseEvent) {
    e.stopPropagation();
    setDockLevel("delete_confirm");
  }

  function handleDeleteConfirm(e: React.MouseEvent) {
    e.stopPropagation();
    onRemove?.(skill);
    setDockLevel(null);
  }

  function handleRenameAction(e: React.MouseEvent) {
    e.stopPropagation();
    // Placeholder — no real rename
    setDockLevel(null);
  }

  function handleRecategorizeAction(e: React.MouseEvent) {
    e.stopPropagation();
    // Placeholder — no real recategorize
    setDockLevel(null);
  }

  function handleNewWorkspaceAction(e: React.MouseEvent) {
    e.stopPropagation();
    // Placeholder — no real new workspace
    setDockLevel(null);
  }

  function handleExistingWorkspaceAction(e: React.MouseEvent) {
    e.stopPropagation();
    // Placeholder — no real existing workspace
    setDockLevel(null);
  }

  return (
    <div ref={outerRef}>
      <WodenCard
        compact
        className="group relative rounded-2xl border-zinc-200 bg-white px-4 py-3.5 shadow-sm hover:shadow-md"
        as="div"
      >
        <div
          className="flex cursor-pointer items-center gap-3.5"
          onClick={handleCardBodyClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleCardBodyClick(); } }}
        >
          {/* ── Icon — automatic capability icon in circular badge ── */}
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500">
            <SkillCapabilityIcon skill={skill} size={18} />
          </div>

          {/* ── Content — always visible, never changes ── */}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="truncate text-sm font-semibold leading-5 text-zinc-950">
                {skill.name}
              </h3>
              <WodenCategoryBadge category={category} className="shrink-0" />
            </div>
            <p className="mt-1 line-clamp-1 text-xs leading-5 text-zinc-500">
              {skill.description}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-[11px] text-zinc-400">{lastUsed}</p>
              {runtimeStatus && (
                <SkillRuntimeStatusBadge
                  status={runtimeStatus.status}
                  missing={runtimeStatus.missing}
                />
              )}
            </div>
          </div>

          {/* ── Right side: favorite star + "..." or Action Dock ── */}
          <div className="relative flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            {/* ── Favorite star — always visible ── */}
            <button
              type="button"
              aria-label={isFavorite ? "移除收藏" : "添加收藏"}
              onClick={handleFavoriteClick}
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-amber-50"
            >
              <Star
                size={14}
                className={isFavorite ? "fill-amber-400 text-amber-400" : "text-zinc-300 hover:text-amber-400"}
              />
            </button>

            {dockLevel === null ? (
              /* ── "..." button — hidden by default, shown on card hover ── */
              <button
                type="button"
                onClick={handleMoreClick}
                aria-label="更多操作"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 opacity-0 transition-all duration-150 hover:bg-zinc-100 hover:text-zinc-600 group-hover:opacity-100"
              >
                <EllipsisVertical size={14} />
              </button>
            ) : (
              /* ── Local Action Dock — slides in from the right ── */
              <div className="animate-dock-in flex items-center gap-1">
                {dockLevel === "base" && (
                  <FirstLevelActions
                    onManage={(e) => expandTo(e, "manage")}
                    onReference={(e) => expandTo(e, "reference")}
                    onDelete={handleDeleteAction}
                    onOpen={handleOpen}
                  />
                )}
                {dockLevel === "manage" && (
                  <ManageActions
                    onBack={goBackToBase}
                    onRename={handleRenameAction}
                    onRecategorize={handleRecategorizeAction}
                  />
                )}
                {dockLevel === "reference" && (
                  <ReferenceActions
                    onBack={goBackToBase}
                    onNewWorkspace={handleNewWorkspaceAction}
                    onExistingWorkspace={handleExistingWorkspaceAction}
                  />
                )}
                {dockLevel === "delete_confirm" && (
                  <DeleteConfirmActions
                    onConfirm={handleDeleteConfirm}
                    onBack={goBackToBase}
                  />
                )}

                {/* ── × close button — always at right edge of dock ── */}
                <button
                  type="button"
                  onClick={closeDock}
                  aria-label="关闭操作栏"
                  className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>
        </div>
      </WodenCard>
    </div>
  );
}

/* ── First-level actions row ── */
function FirstLevelActions({
  onManage,
  onReference,
  onDelete,
  onOpen,
}: {
  onManage: (e: React.MouseEvent) => void;
  onReference: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
  onOpen: () => void;
}) {
  return (
    <>
      <ActionPill
        icon={<Trash2 size={12} />}
        label="删除请求"
        danger
        title="删除请求"
        onClick={onDelete}
      />
      <div className="mx-1 h-5 w-px bg-zinc-200" />
      <ActionPill
        icon={<Pencil size={12} />}
        label="管理"
        suffix={<ChevronRight size={10} />}
        title="管理名称与分类"
        onClick={onManage}
      />
      <ActionPill
        icon={<FolderOpen size={12} />}
        label="加到工作区"
        suffix={<ChevronRight size={10} />}
        title="加到工作区"
        onClick={onReference}
      />
      <ActionPill
        icon={<ExternalLink size={12} />}
        label="打开"
        title="打开 Skill 工作区"
        primary
        onClick={onOpen}
      />
    </>
  );
}

/* ── Manage mode actions ── */
function ManageActions({
  onBack,
  onRename,
  onRecategorize,
}: {
  onBack: (e: React.MouseEvent) => void;
  onRename: (e: React.MouseEvent) => void;
  onRecategorize: (e: React.MouseEvent) => void;
}) {
  return (
    <>
      <ActionPill
        icon={<ChevronRight size={12} />}
        label="返回"
        title="返回默认操作"
        onClick={onBack}
      />
      <div className="mx-1 h-5 w-px bg-zinc-200" />
      <ActionPill
        icon={<Pencil size={12} />}
        label="重命名"
        title="重命名 Skill 名称"
        onClick={onRename}
      />
      <ActionPill
        icon={<Edit3 size={12} />}
        label="修改分类"
        title="修改 Skill 分类"
        onClick={onRecategorize}
      />
    </>
  );
}

/* ── Workspace-reference mode actions ── */
function ReferenceActions({
  onBack,
  onNewWorkspace,
  onExistingWorkspace,
}: {
  onBack: (e: React.MouseEvent) => void;
  onNewWorkspace: (e: React.MouseEvent) => void;
  onExistingWorkspace: (e: React.MouseEvent) => void;
}) {
  return (
    <>
      <ActionPill
        icon={<ChevronRight size={12} />}
        label="返回"
        title="返回默认操作"
        onClick={onBack}
      />
      <div className="mx-1 h-5 w-px bg-zinc-200" />
      <ActionPill
        icon={<Plus size={12} />}
        label="新建工作区卡片"
        title="新建工作区卡片（占位）"
        onClick={onNewWorkspace}
      />
      <ActionPill
        icon={<FolderOpen size={12} />}
        label="添加到已有工作区"
        title="添加到已有工作区（占位）"
        onClick={onExistingWorkspace}
      />
    </>
  );
}

/* ── Delete confirmation actions ── */
function DeleteConfirmActions({
  onConfirm,
  onBack,
}: {
  onConfirm: (e: React.MouseEvent) => void;
  onBack: (e: React.MouseEvent) => void;
}) {
  return (
    <>
      <span className="px-1 text-xs text-zinc-500" data-testid="delete-confirm-message">确定删除这个 Skill？删除后不会再显示。</span>
      <ActionPill
        icon={<Trash2 size={12} />}
        label="确认删除"
        danger
        title="确认从技能中心永久删除"
        onClick={onConfirm}
        data-testid="delete-confirm-button"
      />
      <ActionPill
        icon={<X size={12} />}
        label="取消"
        title="取消删除"
        onClick={onBack}
        data-testid="delete-cancel-button"
      />
    </>
  );
}

/* ── Shared ActionPill component ── */
function ActionPill({
  icon,
  label,
  suffix,
  danger,
  primary,
  title,
  onClick,
  "data-testid": dataTestId,
}: {
  icon: React.ReactNode;
  label: string;
  suffix?: React.ReactNode;
  danger?: boolean;
  primary?: boolean;
  title?: string;
  onClick: (e: React.MouseEvent) => void;
  "data-testid"?: string;
}) {
  let style = "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-800";
  if (danger) style = "text-red-500 hover:bg-red-50 hover:text-red-600";
  if (primary) style = "text-blue-600 hover:bg-blue-50 hover:text-blue-700";

  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      data-testid={dataTestId}
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${style}`}
    >
      {icon}
      {label}
      {suffix && <span className="opacity-60">{suffix}</span>}
    </button>
  );
}