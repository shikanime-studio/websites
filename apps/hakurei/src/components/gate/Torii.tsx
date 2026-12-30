const papers = ["first", "second", "third", "fourth"];

/** The name of the shrine, as it is written on its gate everywhere. */
const plaque = "博麗";

/** The gate that one looks through. The black beam above it is the header. */
export function Torii() {
  return (
    <div aria-hidden="true" className="torii">
      <i className="pillar pillar--left" />
      <i className="pillar pillar--right" />
      <svg className="lintel" preserveAspectRatio="none" viewBox="0 0 1200 90">
        <path d="M0 0H1200V44Q600 92 0 44Z" fill="#8f150f" />
        <path d="M0 0H1200V30Q600 78 0 30Z" fill="#d42a1c" />
      </svg>
      <i className="crossbar" />
      <span className="plaque" lang="ja">
        {plaque}
      </span>
      <svg className="rope" preserveAspectRatio="none" viewBox="0 0 1200 170">
        <path d="M0 0Q600 150 1200 0V22Q600 176 0 22Z" fill="#e9dfc4" />
        <path d="M0 14Q600 166 1200 14V22Q600 176 0 22Z" fill="#b9a983" />
      </svg>
      <div className="papers">
        {papers.map((paper) => (
          <svg key={paper} viewBox="0 0 44 92">
            <path
              d="M8 0H28V22H38V46H30V68H40V92H18V68H10V46H2V22H8Z"
              fill="#fff"
            />
            <path
              d="M8 22H28V26H8ZM10 46H30V50H10ZM18 68H30V72H18Z"
              fill="#c9c3dc"
            />
          </svg>
        ))}
      </div>
    </div>
  );
}
