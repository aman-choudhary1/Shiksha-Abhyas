import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

Widget _empty(IconData icon, String title, String message) => ListView(
  physics: const AlwaysScrollableScrollPhysics(),
  children: [
    const SizedBox(height: 40),
    EmptyState(icon: icon, title: title, message: message),
  ],
);

// ── Learning feedback ────────────────────────────────────────────────────

/// What teachers say about the child's learning, subject by subject.
class FeedbackScreen extends StatelessWidget {
  const FeedbackScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Learning Feedback',
      subtitle: childName,
      child: AsyncPage<List<FeedbackItem>>(
        message: 'Loading feedback…',
        load: () => PlusApi.feedback(childId),
        builder: (context, list, reload) {
          if (list.isEmpty) {
            return _empty(
              LucideIcons.messageSquareHeart,
              'No feedback yet',
              'Teachers\' feedback about learning will appear here.',
            );
          }
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              for (var i = 0; i < list.length; i++) ...[
                FadeIn(index: i.clamp(0, 5), child: _FeedbackCard(list[i])),
                const SizedBox(height: 12),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _FeedbackCard extends StatelessWidget {
  const _FeedbackCard(this.f);
  final FeedbackItem f;

  @override
  Widget build(BuildContext context) {
    final style = subjectStyle(f.subject);
    return TintCard(
      color: style.color,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              IconBubble(style.icon, style.color, size: 42),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(f.subject, style: AppText.h3.copyWith(fontSize: 15.5)),
                    Text(
                      [
                        if (f.teacher != null) f.teacher!,
                        if (f.term != null) f.term!,
                      ].join(' · '),
                      style: AppText.small,
                    ),
                  ],
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (var i = 1; i <= 5; i++)
                    Icon(
                      LucideIcons.star,
                      size: 16,
                      color: i <= f.rating
                          ? const Color(0xFFF59E0B)
                          : AppColors.border,
                      fill: i <= f.rating ? 1 : 0,
                    ),
                ],
              ),
            ],
          ),
          if (f.strengths != null) ...[
            const SizedBox(height: 12),
            _Note(
              LucideIcons.thumbsUp,
              'Going well',
              f.strengths!,
              AppColors.success,
            ),
          ],
          if (f.nextSteps != null) ...[
            const SizedBox(height: 8),
            _Note(
              LucideIcons.sprout,
              'Next step',
              f.nextSteps!,
              AppColors.primaryDeep,
            ),
          ],
          const SizedBox(height: 8),
          Text(prettyDate(f.date), style: AppText.small),
        ],
      ),
    );
  }
}

class _Note extends StatelessWidget {
  const _Note(this.icon, this.title, this.text, this.color);
  final IconData icon;
  final String title;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 17, color: color),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppText.small.copyWith(
                    color: color,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  text,
                  style: AppText.bodyText.copyWith(
                    color: AppColors.ink,
                    fontSize: 13.5,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── Co-curricular activities ─────────────────────────────────────────────

class ActivitiesScreen extends StatelessWidget {
  const ActivitiesScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Co-Curricular Activities',
      subtitle: childName,
      child: AsyncPage<List<ActivityItem>>(
        message: 'Loading activities…',
        load: () => PlusApi.activities(childId),
        builder: (context, list, reload) {
          if (list.isEmpty) {
            return _empty(
              LucideIcons.palette,
              'No activities yet',
              'Sports, arts and clubs your child joins will show up here.',
            );
          }
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              for (var i = 0; i < list.length; i++) ...[
                FadeIn(index: i.clamp(0, 5), child: _ActivityCard(list[i])),
                const SizedBox(height: 10),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _ActivityCard extends StatelessWidget {
  const _ActivityCard(this.a);
  final ActivityItem a;

  @override
  Widget build(BuildContext context) {
    return TintCard(
      color: a.color,
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconBubble(a.icon, a.color, size: 46),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(a.name, style: AppText.h3.copyWith(fontSize: 15)),
                    AppBadge(a.categoryLabel, color: a.color),
                  ],
                ),
                if (a.role != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    a.role!,
                    style: AppText.bodyText.copyWith(
                      color: AppColors.ink,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                if (a.description != null) ...[
                  const SizedBox(height: 2),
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

// ── Gallery ──────────────────────────────────────────────────────────────

class GalleryScreen extends StatelessWidget {
  const GalleryScreen({super.key, required this.childId});
  final int childId;

  void _open(BuildContext context, GalleryPhoto p) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(20),
              child: InteractiveViewer(child: _Photo(p.imageUrl)),
            ),
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(p.title, style: AppText.h3),
                  if (p.caption != null)
                    Text(p.caption!, style: AppText.bodyText),
                  const SizedBox(height: 4),
                  Text(prettyDate(p.date), style: AppText.small),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Gallery',
      subtitle: 'School moments',
      child: AsyncPage<List<GalleryPhoto>>(
        message: 'Loading photos…',
        load: () => PlusApi.gallery(childId),
        builder: (context, list, reload) {
          if (list.isEmpty) {
            return _empty(
              LucideIcons.images,
              'No photos yet',
              'Photos from school events will be shared here.',
            );
          }
          return GridView.builder(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 220,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 0.9,
            ),
            itemCount: list.length,
            itemBuilder: (context, i) {
              final p = list[i];
              return GestureDetector(
                onTap: () => _open(context, p),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(20),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      _Photo(p.imageUrl),
                      Positioned(
                        left: 0,
                        right: 0,
                        bottom: 0,
                        child: Container(
                          padding: const EdgeInsets.fromLTRB(12, 22, 12, 10),
                          decoration: const BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [Colors.transparent, Color(0xB3000000)],
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                p.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                  fontFamily: AppText.heading,
                                ),
                              ),
                              Text(
                                prettyDate(p.date),
                                style: const TextStyle(
                                  color: Colors.white70,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

/// A network photo with a soft placeholder while loading or if it fails.
class _Photo extends StatelessWidget {
  const _Photo(this.url);
  final String url;

  @override
  Widget build(BuildContext context) {
    Widget placeholder(IconData icon) => Container(
      color: AppColors.tint(AppColors.primary, 0.1),
      alignment: Alignment.center,
      child: Icon(icon, color: AppColors.primary, size: 30),
    );
    return Image.network(
      url,
      fit: BoxFit.cover,
      loadingBuilder: (context, child, progress) =>
          progress == null ? child : placeholder(LucideIcons.image),
      errorBuilder: (context, error, stack) =>
          placeholder(LucideIcons.imageOff),
    );
  }
}
