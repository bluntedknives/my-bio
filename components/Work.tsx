"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { PROJECTS, type Project } from "../lib/projects";

function ProjectDetail({ project, onBack }: { project: Project; onBack: () => void }) {
  return (
    <div className="pj-detail">
      <div className="pj-detail-top">
        <button className="pj-back" onClick={onBack}>
          <ChevronLeft strokeWidth={2} />
          projects
        </button>
        <span className="pj-current">current project</span>
      </div>

      <div className="pj-hero" style={{ ["--pj-accent" as string]: project.accent }}>
        <img src={project.image} alt={`${project.name} screenshot`} />
      </div>

      <div className="pj-head">
        <span className="pj-logo" style={{ ["--pj-accent" as string]: project.accent }}>
          {project.logo}
        </span>
        <div className="pj-head-text">
          <h2 className="pj-title">{project.name}</h2>
          <p className="pj-tagline">{project.tagline}</p>
        </div>
        <a className="pj-visit" href={project.href} target="_blank" rel="noreferrer">
          visit
          <ArrowUpRight strokeWidth={1.8} />
        </a>
      </div>

      <div className="pj-stats">
        {project.stats.map((stat) => (
          <div key={stat.label} className="pj-stat">
            <div className="pj-stat-label">{stat.label}</div>
            <div className="pj-stat-value">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="pj-block">
        <div className="pj-label">built with</div>
        <div className="pj-stack">
          {project.stack.map((item) => (
            <span key={item} className="pj-chip">
              {item}
            </span>
          ))}
        </div>
      </div>

      {project.sections.map((section) => (
        <div key={section.label} className="pj-block">
          <div className="pj-label">{section.label}</div>
          {section.body.map((paragraph, index) => (
            <p key={index} className="pj-para">
              {paragraph}
            </p>
          ))}
        </div>
      ))}

      {project.features && (
        <div className="pj-block">
          <div className="pj-label">features</div>
          <div className="pj-features">
            {project.features.map((feature) => (
              <div key={feature.title} className="pj-feature">
                <div className="pj-feature-title">{feature.title}</div>
                <div className="pj-feature-body">{feature.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Work() {
  const [selected, setSelected] = useState<Project | null>(null);

  if (selected) return <ProjectDetail project={selected} onBack={() => setSelected(null)} />;

  return (
    <div className="pj-list">
      <div className="pj-list-head">
        <h2 className="pj-list-title">projects</h2>
        <p className="pj-list-sub">things i&apos;ve shipped. open one for the full story.</p>
      </div>

      {PROJECTS.map((project) => (
        <button
          key={project.slug}
          className="pj-card"
          style={{ ["--pj-accent" as string]: project.accent }}
          onClick={() => setSelected(project)}
        >
          <span className="pj-shot">
            <img src={project.image} alt={`${project.name} screenshot`} />
          </span>
          <span className="pj-foot">
            <span className="pj-logo">{project.logo}</span>
            <span className="pj-foot-text">
              <span className="pj-name">{project.name}</span>
              <span className="pj-desc">{project.tagline}</span>
            </span>
            <span className="pj-year">{project.year}</span>
            <ChevronRight className="pj-chev" strokeWidth={1.8} />
          </span>
        </button>
      ))}
    </div>
  );
}
