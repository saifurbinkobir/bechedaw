import {
  listUserNotifications,
  markUserNotificationRead,
  parseNotificationObjectId,
} from "../../models/user/notifications.model.js";

export async function getUserNotificationsHandler(req, res, next) {
  try {
    const result = await listUserNotifications(req.userAccount._id);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
}

export async function markUserNotificationReadHandler(req, res, next) {
  try {
    const notificationId = parseNotificationObjectId(req.params.notificationId);
    if (!notificationId) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification id.",
      });
    }

    const result = await markUserNotificationRead(
      req.userAccount._id,
      notificationId
    );
    if (!result.ok) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({ success: true, data: { id: notificationId.toString(), read: true } });
  } catch (error) {
    return next(error);
  }
}
