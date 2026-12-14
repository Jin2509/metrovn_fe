import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/api";
import type { AnnouncementScope } from "@/stores/announcements";
import {
  ANNOUNCEMENTS_KEY,
  draftPrefillStore,
  emptyDraft,
  imageError,
  saveDraft,
  submitDraft,
  validateDraft,
} from "@/pages/notifications/notifications.service";
import type { AnnouncementDraft } from "@/pages/notifications/notifications.types";

export function useComposer(onDone: () => void) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AnnouncementDraft>(() => emptyDraft());
  const [editingId, setEditingId] = useState<string | undefined>();
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  /** Ảnh minh hoạ chọn mới; tải lên sau khi lưu thông báo. */
  const [image, setImage] = useState<File | null>(null);

  // Mở từ Bản đồ / Ga / lịch sử (sửa bản nháp): lấy dữ liệu đã chuẩn bị rồi xóa để không lặp lại.
  const prefill = draftPrefillStore.use();
  useEffect(() => {
    if (!prefill) return;
    setDraft({ ...emptyDraft(), ...prefill.draft });
    setEditingId(prefill.editingId);
    setImage(null);
    setSubmitted(false);
    draftPrefillStore.set(() => null);
  }, [prefill]);

  const imageMsg = imageError(image);
  const errors = { ...validateDraft(draft), ...(imageMsg ? { image: imageMsg } : {}) };

  const update = (patch: Partial<AnnouncementDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setScope = (scope: AnnouncementScope) =>
    setDraft((d) => ({
      ...d,
      scope,
      lineId: scope === "LINE" || scope === "STATION" ? d.lineId : undefined,
      stationId: scope === "STATION" ? d.stationId : undefined,
      targetRole: scope === "ROLE" ? d.targetRole : undefined,
    }));

  const reset = () => {
    setDraft(emptyDraft());
    setEditingId(undefined);
    setImage(null);
    setSubmitted(false);
  };

  /** `submit`: lưu rồi gửi Manager duyệt; ngược lại chỉ lưu nháp. Trả về false nếu còn lỗi. */
  const run = async (submit: boolean) => {
    setSubmitted(true);
    if (sending || Object.keys(errors).length) return false;
    setSending(true);
    try {
      const { saved, imageFailure } = submit
        ? await submitDraft(draft, editingId, image)
        : await saveDraft(draft, editingId, image);
      await queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY });
      if (imageFailure) {
        // Thông báo đã lưu thành nháp: giữ form ở chế độ sửa để chọn lại ảnh, không tạo bản trùng.
        setEditingId(String(saved.id));
        toast.error(`Đã lưu nháp nhưng chưa tải được ảnh: ${apiErrorMessage(imageFailure)}`);
        return true;
      }
      toast.success(submit ? "Đã gửi Manager duyệt" : "Đã lưu nháp");
      reset();
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSending(false);
    }
    return true;
  };

  return {
    draft,
    editingId,
    update,
    setScope,
    image,
    setImage,
    errors,
    showErrors: submitted,
    submit: () => run(true),
    save: () => run(false),
    sending,
    reset,
  };
}
