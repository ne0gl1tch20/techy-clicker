// Event rules, acknowledgement and rewards remain in core; this adapter supplies display data.
export function createEventRenderer({
  getState, getEventView, getNarrativeEventView, getCompletedEventArchive, getVisibleEventContent,
  hasUnreadEventContent, markEventContentRead, persist, renderAttentionIndicators,
  translate = value => value, onEvents, onArchive
}) {
  const renderEventsPage = () => {
    const state = getState();
    const view = getEventView(state);
    const visibleContent = view.enabled ? getVisibleEventContent() : [];
    let readStateChanged = false;
    for (const item of visibleContent) {
      if (!hasUnreadEventContent(state, [item])) continue;
      readStateChanged = markEventContentRead(state, item.id, item.contentVersion) || readStateChanged;
    }
    if (readStateChanged) void persist();
    onEvents?.({
      enabled: view.enabled,
      seasonal: view.seasonal || null,
      story: getNarrativeEventView?.(state) || null,
      tasks: view.tasks || [],
      claimedCount: view.claimedCount || 0,
      betaRewardTotal: view.betaRewardTotal || 0
    });
    renderAttentionIndicators();
  };
  const renderEventArchive = () => onArchive?.(getCompletedEventArchive());
  return { renderEventsPage, renderEventArchive };
}
