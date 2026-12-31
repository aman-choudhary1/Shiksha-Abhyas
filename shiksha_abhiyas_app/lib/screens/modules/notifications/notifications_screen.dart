import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import '../parent/parent_bloc/parent_bloc.dart';
import '../parent/parent_data.dart';

/// Announcements for parents (GET /api/parent/notifications).
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ParentData(
      builder: (context, d, refresh) {
        final notices = d.notices;
        final unread = d.unread;
        return RefreshIndicator(
          onRefresh: refresh,
          child: notices.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: const [
                    SizedBox(height: 60),
                    EmptyState(
                      icon: LucideIcons.bellOff,
                      title: 'No announcements yet',
                      message: 'School circulars and alerts will show up here.',
                    ),
                  ],
                )
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(18, 0, 18, kNavClearance),
                  itemCount: notices.length + (unread > 0 ? 1 : 0),
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (_, i) {
                    if (unread > 0 && i == 0) {
                      return Text(
                        '$unread unread',
                        style: AppText.label.copyWith(
                          color: AppColors.primaryDeep,
                        ),
                      );
                    }
                    final n = notices[unread > 0 ? i - 1 : i];
                    return FadeIn(
                      index: i.clamp(0, 4),
                      child: _NoticeCard(
                        notice: n,
                        unread: !n.isRead,
                        onTap: () => context.read<ParentBloc>().add(
                          MarkNoticeReadEvent(n.id),
                        ),
                      ),
                    );
                  },
                ),
        );
      },
    );
  }
}

class _NoticeCard extends StatelessWidget {
  const _NoticeCard({
    required this.notice,
    required this.unread,
    required this.onTap,
  });
  final AppNotice notice;
  final bool unread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = notice.isImportant ? AppColors.rose : AppColors.primary;
    return WhiteCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: notice.isImportant
                  ? const Color(0xFFFDE4E7)
                  : AppColors.tealTint,
              shape: BoxShape.circle,
            ),
            child: Icon(
              notice.isImportant ? LucideIcons.bellRing : LucideIcons.bell,
              size: 18,
              color: color,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  notice.title,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.text,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  notice.body,
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textMuted,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    if (notice.isImportant) ...[
                      const MiniTag('Important', color: AppColors.rose),
                      const SizedBox(width: 8),
                    ],
                    Text(
                      formatDate(notice.createdAt),
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textDim,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (unread)
            Container(
              width: 9,
              height: 9,
              margin: const EdgeInsets.only(left: 8, top: 4),
              decoration: const BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
            ),
        ],
      ),
    );
  }
}
