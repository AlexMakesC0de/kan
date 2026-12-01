import { startOfDay } from "date-fns";

import type { ListStatus } from "@kan/shared/ext";
import { resolveListStatus } from "@kan/shared/ext";

import { formatMemberDisplayName } from "../../utils/helpers";

export const UNASSIGNED_COLUMN = "unassigned";

export interface PeopleMember {
  publicId: string;
  email: string;
  user: { name: string | null; email: string; image: string | null } | null;
  status?: string;
}

interface PeopleCardBase {
  publicId: string;
  dueDate: string | null;
  members: PeopleMember[];
}

export interface PeopleCard<C> {
  card: C;
  done: boolean;
  late: boolean;
}

export interface PeopleGroup<C> {
  listPublicId: string;
  listName: string;
  cards: PeopleCard<C>[];
}

export interface PeopleColumn<C> {
  key: string;
  member: PeopleMember | null;
  name: string;
  // Paused people and people no longer on the board cannot be assigned.
  droppable: boolean;
  incomplete: number;
  late: number;
  groups: PeopleGroup<C>[];
}

const collator = new Intl.Collator(undefined, { sensitivity: "base" });

export const memberName = (member: PeopleMember) =>
  formatMemberDisplayName(
    member.user?.name ?? null,
    member.user?.email ?? member.email,
  );

export function buildPeopleColumns<C extends PeopleCardBase>(
  lists: { publicId: string; name: string; cards: C[] }[],
  storedStatuses: Record<string, ListStatus | undefined>,
  boardMembers: PeopleMember[],
  showEveryone: boolean,
  now: Date,
): PeopleColumn<C>[] {
  const today = startOfDay(now).getTime();
  const assignable = new Map(
    boardMembers
      .filter((member) => member.user !== null && member.status !== "paused")
      .map((member) => [member.publicId, member]),
  );

  const unassigned: PeopleColumn<C> = {
    key: UNASSIGNED_COLUMN,
    member: null,
    name: "",
    droppable: true,
    incomplete: 0,
    late: 0,
    groups: [],
  };
  const people = new Map<string, PeopleColumn<C>>();
  const columnFor = (member: PeopleMember) => {
    let column = people.get(member.publicId);
    if (!column) {
      const known = assignable.get(member.publicId) ?? member;
      column = {
        key: member.publicId,
        member: known,
        name: memberName(known),
        droppable: assignable.has(member.publicId),
        incomplete: 0,
        late: 0,
        groups: [],
      };
      people.set(member.publicId, column);
    }
    return column;
  };

  for (const list of lists) {
    const { status } = resolveListStatus(
      list.name,
      storedStatuses[list.publicId],
    );
    const done = status === "done";
    for (const card of list.cards) {
      const due = card.dueDate ? new Date(card.dueDate).getTime() : null;
      const late = !done && due !== null && due < today;
      const targets =
        card.members.length > 0 ? card.members.map(columnFor) : [unassigned];
      for (const column of targets) {
        let group = column.groups.at(-1);
        if (group?.listPublicId !== list.publicId) {
          group = {
            listPublicId: list.publicId,
            listName: list.name,
            cards: [],
          };
          column.groups.push(group);
        }
        group.cards.push({ card, done, late });
        if (!done) column.incomplete++;
        if (late) column.late++;
      }
    }
  }

  if (showEveryone) for (const member of assignable.values()) columnFor(member);

  const sorted = [...people.values()].sort((a, b) =>
    collator.compare(a.name, b.name),
  );
  return [unassigned, ...sorted];
}

export interface ToggleStep {
  memberPublicId: string;
  // What toggleCardMember must report; anything else means the card changed.
  expectNewMember: boolean;
}

export function reassignSteps(
  cardMemberPublicIds: string[],
  from: string,
  to: string,
): ToggleStep[] {
  if (from === to) return [];
  const steps: ToggleStep[] = [];
  if (to !== UNASSIGNED_COLUMN && !cardMemberPublicIds.includes(to))
    steps.push({ memberPublicId: to, expectNewMember: true });
  if (from !== UNASSIGNED_COLUMN)
    steps.push({ memberPublicId: from, expectNewMember: false });
  return steps;
}
