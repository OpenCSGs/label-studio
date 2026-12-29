import { useCallback, useEffect, useMemo, useState } from "react";
import { inject, observer } from "mobx-react";
import { useCopyText } from "@humansignal/core";
import { isDefined, userDisplayName } from "@humansignal/core/lib/utils/helpers";
import { cn } from "../../utils/bem";
import {
  IconAnnotationGroundTruth,
  IconAnnotationSkipped2,
  IconDraftCreated2,
  IconDuplicate,
  IconLink,
  IconTrashRect,
  IconCommentResolved,
  IconCommentUnresolved,
  IconSparks,
  IconStar,
  IconStarOutline,
  IconAnalytics,
  IconViewAll,
  IconClipboardCheck,
} from "@humansignal/icons";
import { Tooltip, Userpic, ToastType, useToast } from "@humansignal/ui";
import { TimeAgo } from "../../common/TimeAgo/TimeAgo";
import { useDropdown } from "@humansignal/ui";
import { isFF } from "../../utils/feature-flags";

// eslint-disable-next-line
// @ts-ignore
import { confirm } from "../../common/Modal/Modal";
import { useEditorT } from "../../utils/i18n";
import { type ContextMenuAction, ContextMenu, ContextMenuTrigger, type MenuActionOnClick } from "../ContextMenu";
import "./AnnotationButton.scss";

interface AnnotationButtonInterface {
  entity?: any;
  capabilities?: any;
  annotationStore?: any;
  store: any;
  onAnnotationChange?: () => void;
}

const renderCommentIcon = (ent: any) => {
  if (ent.unresolved_comment_count > 0) {
    return IconCommentUnresolved;
  }
  if (ent.comment_count > 0) {
    return IconCommentResolved;
  }

  return null;
};

const renderCommentTooltip = (ent: any) => {
  if (ent.unresolved_comment_count > 0) {
    return "Unresolved Comments";
  }
  if (ent.comment_count > 0) {
    return "All Comments Resolved";
  }

  return "";
};

const injector = inject(({ store }) => {
  return {
    store,
  };
});

export const AnnotationButton = observer(
  ({ entity, capabilities, annotationStore, onAnnotationChange }: AnnotationButtonInterface) => {
    const t = useEditorT();
    const iconSize = 32;
    const isPrediction = entity.type === "prediction";
    const username = userDisplayName(
      entity.user ?? {
        firstName: entity.createdBy || "Admin",
      },
    );
    const [isGroundTruth, setIsGroundTruth] = useState<boolean>();
    const infoIsHidden = annotationStore.store?.hasInterface("annotations:hide-info");
    let hiddenUser = null;

    if (infoIsHidden) {
      // this data can be missing in tests, but we don't have `infoIsHidden` there, so hiding logic like this
      const currentUser = annotationStore.store.user;
      const isCurrentUser = entity.user?.id === currentUser.id || entity.createdBy === currentUser.email;
      hiddenUser = { email: isCurrentUser ? "Me" : "User" };
    }

    const displayUsername = hiddenUser ? hiddenUser.email : username;

    const CommentIcon = renderCommentIcon(entity);
    // need to find a more reliable way to grab this value
    // const historyActionType = annotationStore.history.toJSON()?.[0]?.actionType;

    useEffect(() => {
      setIsGroundTruth(entity.ground_truth);
    }, [entity, entity.ground_truth]);

    const clickHandler = useCallback(() => {
      const { selected, id, type } = entity;

      if (!selected) {
        if (type === "prediction") {
          annotationStore.selectPrediction(id, { exitViewAll: true });
        } else {
          annotationStore.selectAnnotation(id, { exitViewAll: true });
        }
      }
    }, [entity]);

    const AnnotationButtonContextMenu = injector(
      observer(({ entity, capabilities, store }: AnnotationButtonInterface) => {
        const t = useEditorT();
        const annotationLink = useMemo(() => {
          const url = new URL(window.location.href);
          if (entity.pk) {
            url.searchParams.set("annotation", entity.pk);
          }
          // In case of targeting directly an annotation, we don't want to show the region in the URL
          // otherwise it will be shown as a region link
          url.searchParams.delete("region");
          return url.toString();
        }, [entity.pk]);
        const [copyLink] = useCopyText({ defaultText: annotationLink });
        const toast = useToast();
        const dropdown = useDropdown();
        const clickHandler = () => {
          onAnnotationChange?.();
          dropdown?.close();
        };
        const setGroundTruth = useCallback<MenuActionOnClick>(() => {
          entity.setGroundTruth(!isGroundTruth);
          clickHandler();
        }, [entity]);
        const duplicateAnnotation = useCallback<MenuActionOnClick>(() => {
          const c = annotationStore.addAnnotationFromPrediction(entity);

          window.setTimeout(() => {
            annotationStore.selectAnnotation(c.id, { exitViewAll: true });
            clickHandler();
          });
        }, [entity]);
        const linkAnnotation = useCallback<MenuActionOnClick>(() => {
          copyLink();
          dropdown?.close();
          toast?.show({
            message: t("annotation.toastAnnotationLinkCopied"),
            type: ToastType.info,
          });
        }, [copyLink, dropdown, toast, t]);
        const [copyAnnotationId] = useCopyText({ defaultText: entity.pk?.toString() ?? entity.id?.toString() ?? "" });
        const copyAnnotationIdHandler = useCallback<MenuActionOnClick>(() => {
          copyAnnotationId();
          dropdown?.close();
          toast?.show({
            message: t("annotation.toastAnnotationIdCopied"),
            type: ToastType.info,
          });
        }, [copyAnnotationId, dropdown, toast, t]);
        const openPerformanceDashboard = useCallback<MenuActionOnClick>(() => {
          // Only available in LSE
          const isLSE = (window as any).APP_SETTINGS?.version?.edition === "Enterprise";
          if (!isLSE) return;

          const url = new URL(window.location.origin);
          const useNewAnalytics = isFF("fflag_feat_all_fit_778_analytics_short");

          // Route to different dashboards based on feature flag
          if (useNewAnalytics) {
            url.pathname = "/analytics/member-performance";
          } else {
            url.pathname = "/performance";
          }

          // Add user, project, and annotation context
          if (entity.user?.id) {
            url.searchParams.set("user", entity.user.id);
          }

          const projectMatch = window.location.pathname.match(/\/projects\/(\d+)/);
          if (projectMatch) {
            url.searchParams.set("project", projectMatch[1]);
          }

          window.open(url.toString(), "_blank");
          dropdown?.close();
        }, [entity, annotationStore]);
        const showOtherAnnotations = useCallback<MenuActionOnClick>(() => {
          annotationStore.toggleViewingAllAnnotations();
          clickHandler();
        }, [annotationStore]);
        const deleteAnnotation = useCallback(() => {
          clickHandler();
          confirm({
            title: t("annotation.deleteAnnotationConfirmTitle"),
            body: t("annotation.deleteAnnotationConfirmBody"),
            buttonLook: "negative",
            okText: t("annotation.deleteAnnotationConfirmOk"),
            onOk: () => {
              entity.list.deleteAnnotation(entity);
            },
          });
        }, [entity, t]);
        const isPrediction = entity.type === "prediction";
        const isDraft = !isDefined(entity.pk);
        const showGroundTruth = capabilities.groundTruthEnabled && !isPrediction && !isDraft;
        const showDuplicateAnnotation = capabilities.enableCreateAnnotation && !isDraft;
        const isLSE = (window as any).APP_SETTINGS?.version?.edition === "Enterprise";

        // Check if project ID is available (from store or URL)
        const hasProjectId = !!window.location.pathname.match(/\/projects\/(\d+)/);

        const actions = useMemo<ContextMenuAction[]>(
          () => [
            {
              label: t("annotation.menuCopyAnnotationId"),
              onClick: copyAnnotationIdHandler,
              icon: <IconClipboardCheck width={20} height={20} />,
              enabled: !isDraft,
            },
            {
              label: t(
                isGroundTruth ? "annotation.menuUnsetAsGroundTruth" : "annotation.menuSetAsGroundTruth",
              ),
              onClick: setGroundTruth,
              icon: isGroundTruth ? (
                <IconStar color="#FFC53D" width={iconSize} height={iconSize} />
              ) : (
                <IconStarOutline width={iconSize} height={iconSize} />
              ),
              enabled: showGroundTruth,
            },
            {
              label: t("annotation.menuDuplicateAnnotation"),
              onClick: duplicateAnnotation,
              icon: <IconDuplicate width={20} height={20} />,
              enabled: showDuplicateAnnotation,
            },
            {
              label: t("annotation.menuCopyAnnotationLink"),
              onClick: linkAnnotation,
              icon: <IconLink />,
              enabled: !isDraft && store.hasInterface("annotations:copy-link"),
            },
            {
              label: t("annotation.menuOpenPerformanceDashboard"),
              onClick: openPerformanceDashboard,
              icon: <IconAnalytics width={20} height={20} />,
              enabled: isLSE && hasProjectId && !isDraft && !isPrediction,
            },
            {
              label: t("annotation.menuShowOtherAnnotations"),
              onClick: showOtherAnnotations,
              icon: <IconViewAll width={20} height={20} />,
              enabled: true,
            },
            {
              label: t("annotation.menuDeleteAnnotation"),
              onClick: deleteAnnotation,
              icon: <IconTrashRect />,
              separator: true,
              danger: true,
              enabled: capabilities.enableAnnotationDelete && !isPrediction,
            },
          ],
          [
            entity,
            isGroundTruth,
            isPrediction,
            isDraft,
            isLSE,
            hasProjectId,
            capabilities.enableAnnotationDelete,
            capabilities.enableCreateAnnotation,
            capabilities.groundTruthEnabled,
            copyAnnotationIdHandler,
            openPerformanceDashboard,
            showOtherAnnotations,
            deleteAnnotation,
            t,
          ],
        );

        return <ContextMenu actions={actions} />;
      }),
    );

    return (
      <div
        className={cn("annotation-button").mod({ selected: entity.selected }).toClassName()}
        data-annotation-id={entity.pk ?? entity.id}
      >
        <div className={cn("annotation-button").elem("mainSection").toClassName()} onClick={clickHandler}>
          <div className={cn("annotation-button").elem("picSection").toClassName()}>
            <Userpic
              className={cn("annotation-button").elem("userpic").mod({ prediction: isPrediction }).toClassName()}
              showUsernameTooltip
              username={isPrediction ? entity.createdBy : null}
              user={hiddenUser ?? entity.user ?? { email: entity.createdBy }}
              size={24}
              block="lsf-annotation-button"
            >
              {isPrediction && <IconSparks style={{ width: 18, height: 18 }} />}
            </Userpic>
            {/* TODO: Remove block. Selenium is using this anchor that was mistakenly propagated into this element. */}
            {/* to do: return these icons when we have a better way to grab the history action type */}
            {/* {historyActionType === 'accepted' && <Elem name='status' mod={{ approved: true }}><IconCheckBold /></Elem>}
          {historyActionType && (
            <Elem name='status' mod={{ skipped: true }}>
              <IconCrossBold />
            </Elem>
          )}
          {entity.history.canUndo && (
            <Elem name='status' mod={{ updated: true }}>
              <IconCheckBold />
            </Elem>
          )} */}
          </div>
          <div className={cn("annotation-button").elem("main").toClassName()}>
            <div className={cn("annotation-button").elem("user").toClassName()}>
              <Tooltip title={displayUsername}>
                <span className={cn("annotation-button").elem("name").toClassName()}>{displayUsername}</span>
              </Tooltip>
            </div>
            {!infoIsHidden && (
              <div className={cn("annotation-button").elem("info").toClassName()}>
                <TimeAgo className={cn("annotation-button").elem("date").toClassName()} date={entity.createdDate} />
                {isPrediction && isDefined(entity.score) && (
                  <span title={`Prediction score = ${entity.score}`}>
                    {" · "} {(entity.score * 100).toFixed(2)}%
                  </span>
                )}
              </div>
            )}
          </div>
          {!isPrediction && (
            <div className={cn("annotation-button").elem("icons").toClassName()}>
              {entity.draftId > 0 && (
                <Tooltip title={t("annotation.draft", { defaultValue: "Draft" })}>
                  <div className={cn("annotation-button").elem("icon").mod({ draft: true }).toClassName()}>
                    <IconDraftCreated2 color="#617ADA" />
                  </div>
                </Tooltip>
              )}
              {entity.skipped && (
                <Tooltip title={t("annotation.skipped", { defaultValue: "Skipped" })}>
                  <div className={cn("annotation-button").elem("icon").mod({ skipped: true }).toClassName()}>
                    <IconAnnotationSkipped2 color="#DD0000" />
                  </div>
                </Tooltip>
              )}
              {isGroundTruth && (
                <Tooltip title={t("annotation.groundTruth", { defaultValue: "Ground-truth" })}>
                  <div className={cn("annotation-button").elem("icon").mod({ groundTruth: true }).toClassName()}>
                    <IconAnnotationGroundTruth />
                  </div>
                </Tooltip>
              )}
              {CommentIcon && (
                <Tooltip title={renderCommentTooltip(entity)}>
                  <div className={cn("annotation-button").elem("icon").mod({ comments: true }).toClassName()}>
                    <CommentIcon />
                  </div>
                </Tooltip>
              )}
            </div>
          )}
        </div>
        <ContextMenuTrigger
          className={cn("annotation-button").elem("trigger").toClassName()}
          content={
            <AnnotationButtonContextMenu
              entity={entity}
              capabilities={capabilities}
              annotationStore={annotationStore}
            />
          }
        />
      </div>
    );
  },
);
