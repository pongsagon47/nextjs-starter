import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "กรุณาระบุชื่อผู้ใช้งาน"),
  password: z.string().min(1, "กรุณาระบุรหัสผ่าน"),
});
export type LoginInput = z.infer<typeof loginSchema>;
