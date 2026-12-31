import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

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
            ChipRow(
              labels: subjects,
              selected: subjects.indexOf(selected),
              onChanged: (i) => setState(() => _subject = subjects[i]),
            ),
            const SizedBox(height: 12),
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
                    : ListView.separated(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(
                          18,
                          0,
                          18,
                          kNavClearance,
                        ),
                        itemCount: items.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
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
    final look = subjectLook(material.subject);
    final meta = [
      material.subject,
      material.fileType.toUpperCase(),
      if (sizeLabel.isNotEmpty) sizeLabel,
    ].join(' · ');
    return WhiteCard(
      onTap: onTap,
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: look.color.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(15),
            ),
            child: Icon(LucideIcons.fileText, size: 21, color: look.color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  material.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.text,
                    height: 1.25,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  meta,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            width: 34,
            height: 34,
            decoration: const BoxDecoration(
              color: AppColors.tealTint,
              shape: BoxShape.circle,
            ),
            child: busy
                ? const Padding(
                    padding: EdgeInsets.all(9),
                    child: CircularProgressIndicator(strokeWidth: 2.2),
                  )
                : const Icon(
                    LucideIcons.download,
                    size: 16,
                    color: AppColors.primary,
                  ),
          ),
        ],
      ),
    );
  }
}
