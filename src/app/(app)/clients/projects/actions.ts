"use server";

import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { endContract, setContract } from "@/server/services/time/contracts";
import { createProject, updateProject } from "@/server/services/time/projects";
import { contractInput, isoDate, projectInput } from "@/server/validation";

const id = z.uuid();

export async function saveProjectAction(projectId: string | null, payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = projectInput.parse(payload);
    const project = projectId ? await updateProject(db(), actor, id.parse(projectId), input) : await createProject(db(), actor, input);
    return { id: project.id };
  });
}

export async function setContractAction(payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => ({ id: (await setContract(db(), actor, contractInput.parse(payload))).id }));
}

export async function endContractAction(contractId: string, endsOn: string) {
  const { actor } = await requireUser();
  return attempt(() => endContract(db(), actor, id.parse(contractId), isoDate.parse(endsOn)));
}
