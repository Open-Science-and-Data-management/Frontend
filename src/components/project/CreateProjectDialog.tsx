import React from "react";
import { errorText } from "@/api/errorText";
import { useT } from "@/i18n";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/store/authStore";
import type { Project } from "@/types/project";
import { createProjectOnServer } from "@/store/serverSync";
import { useToastStore } from "@/store/toastStore";

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (project: Project) => void;
}

export const CreateProjectDialog: React.FC<CreateProjectDialogProps> = ({
  open,
  onOpenChange,
  onCreated,
}) => {
  const say = useT();
  const toast = useToastStore((s) => s.toast);
  // A citizen researcher has no committee, so their projects sign their own
  // plans off; everyone else's go to the institution's committee.
  const citizen = useCurrentUser()?.account_type === "citizen";
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");

  const reset = () => {
    setName("");
    setDescription("");
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title={say("project.new")}
      description={say("project.create.intro")}
      confirmLabel={say("project.create.submit")}
      cancelLabel={say("dialog.cancel")}
      onConfirm={async () => {
        if (!name.trim()) return;
        const input = {
          project_name: name.trim(),
          description: description.trim() || undefined,
        };
        // The server sets the plan mode from the account type itself.
        let project;
        try {
          project = await createProjectOnServer(input);
        } catch (err) {
          toast({
            title: { key: "project.create.failed" },
            description: errorText(err).message,
            variant: "destructive",
          });
          return;
        }
        reset();
        onOpenChange(false);
        onCreated?.(project);
      }}
    >
      <div className="space-y-3">
        <div>
          <label
            htmlFor="project-name"
            className="mb-1 block text-sm font-medium"
          >
            {say("project.create.name")}
          </label>
          <Input
            id="project-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={say("project.create.namePlaceholder")}
          />
        </div>
        <div>
          <label
            htmlFor="project-description"
            className="mb-1 block text-sm font-medium"
          >
            {say("project.create.description")}
          </label>
          <Textarea
            id="project-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={say("project.create.descriptionPlaceholder")}
          />
        </div>
        <p className="rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">
          {citizen
            ? say("project.create.citizen")
            : say("project.create.institutional")}
        </p>
      </div>
    </ConfirmDialog>
  );
};
