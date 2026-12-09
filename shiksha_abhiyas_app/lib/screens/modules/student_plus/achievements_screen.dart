import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

/// Awards and recognitions earned at school.
class AchievementsScreen extends StatelessWidget {
  const AchievementsScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Achievements',
      subtitle: childName,
      child: AsyncPage<List<Achievement>>(
        message: 'Loading achievements…',
        load: () => PlusApi.achievements(childId),
        builder: (context, list, reload) {
          if (list.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 40),
                EmptyState(
                  icon: LucideIcons.trophy,
                  title: 'Great things are coming',
                  message: 'Awards and recognitions will be shown here.',
                ),
              ],
            );
          }
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              FadeIn(
                child: SoftCard(
                  padding: const EdgeInsets.all(18),
                  child: Row(
                    children: [
                      const IconChip(
                        LucideIcons.trophy,
                        color: AppColors.primary,
                        size: 52,
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${list.length}', style: AppText.h1),
                            Text(
                              list.length == 1
                                  ? 'achievement so far'
                                  : 'achievements so far',
                              style: AppText.small,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              for (var i = 0; i < list.length; i++) ...[
                FadeIn(index: i.clamp(0, 5), child: _Row(list[i])),
                const SizedBox(height: 10),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row(this.a);
  final Achievement a;

  @override
  Widget build(BuildContext context) {
    return TintCard(
      color: plusAccent('Achievements'),
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconBubble(a.icon, AppColors.primary, size: 44),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(a.title, style: AppText.h3.copyWith(fontSize: 15)),
                if (a.description != null) ...[
                  const SizedBox(height: 3),
                  Text(a.description!, style: AppText.bodyText),
                ],
                const SizedBox(height: 6),
                Text(prettyDate(a.date), style: AppText.small),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
