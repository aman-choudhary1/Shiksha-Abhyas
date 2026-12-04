import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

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
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, kNavClearance),
                  itemCount: notices.length + (unread > 0 ? 1 : 0),
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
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
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(
          color: unread ? AppColors.tint(color, 0.35) : AppColors.border,
        ),
        boxShadow: AppShadows.card,
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Accent strip: red for important, indigo otherwise.
                Container(
                  width: 4,
                  color: unread || notice.isImportant
                      ? color
                      : AppColors.border,
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        IconChip(
                          notice.isImportant
                              ? LucideIcons.bellRing
                              : LucideIcons.bell,
                          color: color,
                          size: 40,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      notice.title,
                                      style: AppText.h3.copyWith(
                                        fontSize: 15,
                                        fontWeight: unread
                                            ? FontWeight.w700
                                            : FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  if (unread)
                                    Container(
                                      width: 9,
                                      height: 9,
                                      margin: const EdgeInsets.only(left: 8),
                                      decoration: BoxDecoration(
                                        color: color,
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(
                                notice.body,
                                style: AppText.bodyText.copyWith(fontSize: 13),
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  if (notice.isImportant) ...[
                                    const AppBadge(
                                      'Important',
                                      color: AppColors.rose,
                                    ),
                                    const SizedBox(width: 8),
                                  ],
                                  const Icon(
                                    LucideIcons.calendar,
                                    size: 13,
                                    color: AppColors.textDim,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    formatDate(notice.createdAt),
                                    style: AppText.small,
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
