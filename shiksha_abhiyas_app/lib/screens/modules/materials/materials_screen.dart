import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import '../parent/parent_data.dart';

/// Study materials for parents (GET /api/parent/materials).
class MaterialsScreen extends StatefulWidget {
  const MaterialsScreen({super.key});

  @override
  State<MaterialsScreen> createState() => _MaterialsScreenState();
}

class _MaterialsScreenState extends State<MaterialsScreen> {
  String _subject = 'All';
  int? _downloading;

  String _size(int bytes) => bytes <= 0
      ? ''
      : bytes >= 1000000
      ? '${(bytes / 1000000).toStringAsFixed(1)} MB'
      : '${(bytes / 1000).round()} KB';

  void _say(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          margin: const EdgeInsets.fromLTRB(16, 0, 16, 96),
          content: Text(text),
        ),
      );
  }

  /// Asks the server for the file (it also counts the download), then opens
  /// it in the phone's browser / PDF viewer.
  Future<void> _download(StudyMaterial m) async {
    if (_downloading != null) return;
    setState(() => _downloading = m.id);
    try {
      final res = await ApiService().get(
        ApiConfig.parentMaterialDownload(m.id),
      );
      final url = '${res['data']['file_url']}';
      final uri = Uri.parse(
        url.startsWith('http') ? url : '${ApiConfig.serverOrigin}$url',
      );
      final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!opened) _say("Couldn't open ${m.title} on this phone.");
    } catch (e) {
      _say('$e'.replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _downloading = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ParentData(
      builder: (context, d, refresh) {
        final all = d.materials;
        final subjects = [
          'All',
          ...{for (final m in all) m.subject},
        ];
        final selected = subjects.contains(_subject) ? _subject : 'All';
        final items = selected == 'All'
            ? all
            : all.where((m) => m.subject == selected).toList();

        return Column(
          children: [
            SizedBox(
              height: 58,
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
                scrollDirection: Axis.horizontal,
                itemCount: subjects.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => FilterPill(
                  subjects[i],
                  selected: selected == subjects[i],
                  onTap: () => setState(() => _subject = subjects[i]),
                ),
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                onRefresh: refresh,
                child: items.isEmpty
                    ? ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        children: const [
                          SizedBox(height: 60),
                          EmptyState(
                            icon: LucideIcons.bookOpen,
                            title: 'No study materials yet',
                            message: 'Revision notes and guides will appear here once uploaded.',
                          ),
                        ],
                      )
                    : GridView.builder(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(
                          16,
                          4,
                          16,
                          kNavClearance,
                        ),
                        itemCount: items.length,
                        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: context.cardColumns,
                          mainAxisSpacing: 14,
                          crossAxisSpacing: 14,
                          mainAxisExtent: context.fit(166, 48),
                        ),
                        itemBuilder: (_, i) => FadeIn(
                          index: i.clamp(0, 4),
                          child: _MaterialTile(
                            material: items[i],
                            sizeLabel: _size(items[i].sizeBytes),
                            busy: _downloading == items[i].id,
                            onTap: () => _download(items[i]),
                          ),
                        ),
                      ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _MaterialTile extends StatelessWidget {
  const _MaterialTile({
    required this.material,
    required this.sizeLabel,
    required this.busy,
    required this.onTap,
  });
  final StudyMaterial material;
  final String sizeLabel;
  final bool busy;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = subjectStyle(material.subject);
    return Container(
      decoration: BoxDecoration(
        color: s.pastel,
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    // Little "document" with a PDF tag.
                    Container(
                      width: 42,
                      height: 50,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(11),
                        boxShadow: [
                          BoxShadow(
                            color: s.color.withValues(alpha: 0.25),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(LucideIcons.fileText, size: 20, color: s.color),
                          const SizedBox(height: 3),
                          Text(
                            material.fileType.toUpperCase(),
                            style: TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 8.5,
                              fontWeight: FontWeight.w800,
                              color: s.color,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Spacer(),
                    MetaItem(
                      LucideIcons.download,
                      '${material.downloads}',
                      color: AppColors.textMuted,
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Expanded(
                  child: Text(
                    material.title,
                    style: AppText.h3.copyWith(fontSize: 15, height: 1.25),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                Text(
                  '${material.subject}${material.classLevel != null ? ' · Class ${material.classLevel}' : ''}',
                  style: AppText.small.copyWith(
                    color: s.color,
                    fontWeight: FontWeight.w600,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Text(sizeLabel, style: AppText.small),
                    const Spacer(),
                    Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: s.color,
                        shape: BoxShape.circle,
                      ),
                      child: busy
                          ? const Padding(
                              padding: EdgeInsets.all(10),
                              child: CircularProgressIndicator(
                                strokeWidth: 2.5,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(
                              LucideIcons.download,
                              size: 17,
                              color: Colors.white,
                            ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
