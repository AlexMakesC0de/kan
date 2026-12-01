import { NotFoundException } from "@nestjs/common";

import * as reportingRepo from "@kan/db/ext/reporting.repo";
import * as permissionRepo from "@kan/db/repository/permission.repo";
import * as workspaceRepo from "@kan/db/repository/workspace.repo";
import { assertPermission } from "@kan/server/utils/permissions";

import { db } from "../../common/session.util.js";

// Shared by reports and My Day so both see exactly the same boards.
export async function resolveScope(input: {
  workspacePublicId: string;
  boardPublicId?: string;
  userId: string;
}) {
  const workspace = await workspaceRepo.getByPublicId(
    db,
    input.workspacePublicId,
  );
  if (!workspace || workspace.deletedAt)
    throw new NotFoundException("Workspace not found");

  await assertPermission(db, input.userId, workspace.id, "board:view");
  await assertPermission(db, input.userId, workspace.id, "card:view");

  const member = await permissionRepo.getMemberWithRole(
    db,
    input.userId,
    workspace.id,
  );
  if (!member) throw new NotFoundException("Workspace not found");

  const accessible = await reportingRepo.getAccessibleBoards(db, {
    workspaceId: workspace.id,
    userId: input.userId,
    isWorkspaceAdmin: member.role === "admin",
  });

  if (input.boardPublicId) {
    const board = accessible.find((b) => b.publicId === input.boardPublicId);
    if (!board) throw new NotFoundException("Board not found");
    return { member, accessible, inScope: [board] };
  }

  return { member, accessible, inScope: accessible };
}
