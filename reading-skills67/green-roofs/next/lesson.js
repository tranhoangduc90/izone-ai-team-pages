
    const source = window.parent.ReadingNativeUi.loaded.content;
    window.GreenRoofsLesson = structuredClone({title:source.title, paragraphs:source.paragraphs,
      groups:source.questionGroups.map(group=>({...group, paragraph:group.sourceParagraph}))});
  