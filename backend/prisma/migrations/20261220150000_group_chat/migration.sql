CREATE TYPE "ChatMessageType" AS ENUM ('TEXT', 'IMAGE', 'FILE');
CREATE TYPE "ChatDeletedBy" AS ENUM ('SENDER', 'TEACHER');

CREATE TABLE "chat_groups" (
  "id" TEXT NOT NULL,
  "standard_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "only_teacher_can_send" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_groups_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "chat_groups_standard_id_key" ON "chat_groups"("standard_id");
ALTER TABLE "chat_groups" ADD CONSTRAINT "chat_groups_standard_id_fkey" FOREIGN KEY ("standard_id") REFERENCES "standards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "chat_messages" (
  "id" TEXT NOT NULL,
  "group_id" TEXT NOT NULL,
  "sender_user_id" TEXT NOT NULL,
  "type" "ChatMessageType" NOT NULL DEFAULT 'TEXT',
  "body" TEXT,
  "file_url" TEXT,
  "file_name" TEXT,
  "file_mime" TEXT,
  "file_size" INTEGER,
  "reply_to_id" TEXT,
  "edited_at" TIMESTAMP(3),
  "deleted_at" TIMESTAMP(3),
  "deleted_by" "ChatDeletedBy",
  "pinned_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "chat_messages_group_id_created_at_idx" ON "chat_messages"("group_id", "created_at" DESC);
CREATE INDEX "chat_messages_group_id_pinned_at_idx" ON "chat_messages"("group_id", "pinned_at");
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "chat_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sender_user_id_fkey" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "chat_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "chat_message_hidden" (
  "message_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  CONSTRAINT "chat_message_hidden_pkey" PRIMARY KEY ("message_id", "user_id")
);
ALTER TABLE "chat_message_hidden" ADD CONSTRAINT "chat_message_hidden_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_message_hidden" ADD CONSTRAINT "chat_message_hidden_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "chat_clears" (
  "group_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "cleared_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_clears_pkey" PRIMARY KEY ("group_id", "user_id")
);
ALTER TABLE "chat_clears" ADD CONSTRAINT "chat_clears_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "chat_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_clears" ADD CONSTRAINT "chat_clears_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "chat_reactions" (
  "message_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "emoji" TEXT NOT NULL,
  CONSTRAINT "chat_reactions_pkey" PRIMARY KEY ("message_id", "user_id", "emoji")
);
ALTER TABLE "chat_reactions" ADD CONSTRAINT "chat_reactions_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_reactions" ADD CONSTRAINT "chat_reactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "chat_reads" (
  "group_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "last_read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_reads_pkey" PRIMARY KEY ("group_id", "user_id")
);
ALTER TABLE "chat_reads" ADD CONSTRAINT "chat_reads_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "chat_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_reads" ADD CONSTRAINT "chat_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "chat_mutes" (
  "group_id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "muted_until" TIMESTAMP(3),
  CONSTRAINT "chat_mutes_pkey" PRIMARY KEY ("group_id", "student_id")
);
ALTER TABLE "chat_mutes" ADD CONSTRAINT "chat_mutes_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "chat_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "chat_mutes" ADD CONSTRAINT "chat_mutes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
