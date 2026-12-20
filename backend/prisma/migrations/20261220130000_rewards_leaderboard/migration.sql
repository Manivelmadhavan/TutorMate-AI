CREATE TYPE "AvatarCategory" AS ENUM ('HAT', 'OUTFIT', 'SHOES');
CREATE TYPE "PointSource" AS ENUM ('ATTENDANCE', 'HOMEWORK', 'TEST', 'BONUS', 'PURCHASE');
CREATE TABLE "avatar_items" (
  "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "name" TEXT NOT NULL, "category" "AvatarCategory" NOT NULL,
  "price" INTEGER NOT NULL, "color" TEXT NOT NULL, "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "avatar_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "avatar_items_slug_key" ON "avatar_items"("slug");
CREATE TABLE "student_items" (
  "id" TEXT NOT NULL, "student_id" TEXT NOT NULL, "item_id" TEXT NOT NULL, "purchased_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "student_items_student_id_item_id_key" ON "student_items"("student_id", "item_id");
CREATE TABLE "student_avatars" (
  "student_id" TEXT NOT NULL, "nickname" TEXT NOT NULL DEFAULT 'Learner', "equipped_hat_id" TEXT,
  "equipped_outfit_id" TEXT, "equipped_shoes_id" TEXT,
  CONSTRAINT "student_avatars_pkey" PRIMARY KEY ("student_id")
);
CREATE TABLE "point_events" (
  "id" TEXT NOT NULL, "student_id" TEXT NOT NULL, "standard_id" TEXT NOT NULL, "source" "PointSource" NOT NULL,
  "source_id" TEXT NOT NULL, "points" INTEGER NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "point_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "point_events_student_id_source_source_id_key" ON "point_events"("student_id", "source", "source_id");
CREATE INDEX "point_events_standard_id_created_at_idx" ON "point_events"("standard_id", "created_at");
CREATE INDEX "point_events_student_id_idx" ON "point_events"("student_id");
ALTER TABLE "student_items" ADD CONSTRAINT "student_items_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_items" ADD CONSTRAINT "student_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "avatar_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_avatars" ADD CONSTRAINT "student_avatars_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_avatars" ADD CONSTRAINT "student_avatars_equipped_hat_id_fkey" FOREIGN KEY ("equipped_hat_id") REFERENCES "avatar_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "student_avatars" ADD CONSTRAINT "student_avatars_equipped_outfit_id_fkey" FOREIGN KEY ("equipped_outfit_id") REFERENCES "avatar_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "student_avatars" ADD CONSTRAINT "student_avatars_equipped_shoes_id_fkey" FOREIGN KEY ("equipped_shoes_id") REFERENCES "avatar_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "point_events" ADD CONSTRAINT "point_events_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "point_events" ADD CONSTRAINT "point_events_standard_id_fkey" FOREIGN KEY ("standard_id") REFERENCES "standards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
