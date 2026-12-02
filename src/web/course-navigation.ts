// src/web/course-navigation.ts
import type { CoursePackage } from '../course-contracts.ts';

export interface ReaderTab {
  id: string;
  kind: 'topic' | 'source';
  courseId: string;
  editionId?: string;
  topicId?: string;
  screenId?: string;
  sourceId?: string;
  sourceOffset?: number;
  revision: number;
  title: string;
  scroll: number;
  review?: boolean;
  reviewActivityId?:string;
  feedback?: Record<string, { optionId?: string; optionIds?: string[]; correct: boolean; support?: string }>;
  pageIndex?: number;
}

export type NavigationPackage = Pick<
  CoursePackage,
  'courseId' | 'revision' | 'plan' | 'editionId'
>;

type Topic = NavigationPackage['plan']['topics'][number];

export function parsePageInput(raw: string, total: number): number | null {
  if (typeof raw !== 'string' || !/^[0-9]+$/.test(raw)) {
    return null;
  }

  if (!Number.isSafeInteger(total) || total < 1) {
    return null;
  }

  const page = Number(raw);

  if (!Number.isSafeInteger(page) || page < 1 || page > total) {
    return null;
  }

  return page - 1;
}

function findTopic(
  pkg: NavigationPackage,
  topicId: string | undefined,
): Topic | null {
  if (typeof topicId !== 'string' || topicId.trim() === '') {
    return null;
  }

  return pkg.plan.topics.find((topic) => topic.id === topicId) ?? null;
}

function clampPageIndex(
  pageIndex: number | undefined,
  pageCount: number,
): number {
  if (typeof pageIndex !== 'number' || !Number.isSafeInteger(pageIndex)) {
    return 0;
  }

  return Math.min(Math.max(pageIndex, 0), pageCount - 1);
}

export function reconcileTab(
  tab: ReaderTab,
  pkg: NavigationPackage,
): ReaderTab | null {
  if (tab.courseId !== pkg.courseId) {
    return null;
  }
  if (tab.editionId && pkg.editionId && tab.editionId !== pkg.editionId) return null;

  if (tab.kind === 'source') {
    return {
      ...tab,
      courseId: pkg.courseId,
    };
  }

  const topic = findTopic(pkg, tab.topicId);

  if (topic === null) {
    return null;
  }

  const screenIds = topic.screenIds;

  if (screenIds.length === 0) {
    return null;
  }

  const currentScreenId = tab.screenId;
  const retainedIndex =
    currentScreenId === undefined ? -1 : screenIds.indexOf(currentScreenId);

  let screenId: string;
  let pageIndex: number;

  if (currentScreenId !== undefined && retainedIndex >= 0) {
    screenId = currentScreenId;
    pageIndex = retainedIndex;
  } else {
    pageIndex = clampPageIndex(tab.pageIndex, screenIds.length);
    screenId = screenIds[pageIndex]!;
  }

  const identityChanged = tab.screenId !== screenId;
  const revisionChanged = tab.revision !== pkg.revision;

  return {
    ...tab,
    courseId: pkg.courseId,
    editionId: pkg.editionId ?? tab.editionId,
    topicId: topic.id,
    screenId,
    title: tab.review ? 'Revisão · ' + topic.title : topic.title,
    revision: pkg.revision,
    scroll: identityChanged || revisionChanged ? 0 : tab.scroll,
    pageIndex,
  };
}

