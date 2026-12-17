import { useState } from 'react';
import ProjectCard from './ProjectCard';
import ProjectModal from './ProjectModal';

interface Project {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  category: string;
  year: string;
  status: string;
  link?: string;
  github?: string;
  image?: string;
  featured?: boolean;
}

interface ProjectFilterProps {
  projects: Project[];
}

const ProjectFilter = ({ projects }: ProjectFilterProps) => {
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleProjectClick = (project: Project) => {
    setSelectedProject(project);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedProject(null);
  };

  const sortedProjects = [...projects].sort((a, b) => Number(b.id) - Number(a.id));

  // Get unique categories
  const categories = ['All', ...Array.from(new Set(sortedProjects.map(project => project.category)))];

  // Count visible projects for display
  const visibleProjects = activeFilter === 'All' 
    ? sortedProjects 
    : sortedProjects.filter(project => project.category === activeFilter);

  return (
    <div>
      {/* Filter Buttons */}
      <div className="flex flex-wrap justify-center gap-3 mb-12">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setActiveFilter(category)}
            className={`px-6 py-3 rounded-lg font-semibold transition-all duration-200 silkscreen-regular ${
              activeFilter === category
                ? 'bg-primary text-white shadow-lg'
                : 'bg-gray-100 text-gray-700 hover:bg-primary-lighter hover:text-primary'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Projects Count */}
      <div className="text-center mb-8">
        <p className="text-gray-600">
          Showing {visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'}
          {activeFilter !== 'All' && ` in ${activeFilter}`}
        </p>
      </div>

      {/* Projects Grid - All projects stay in DOM, filtered with CSS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {sortedProjects.map((project) => {
          const isVisible = activeFilter === 'All' || project.category === activeFilter;
          return (
            <div 
              key={project.id}
              className={`transition-all duration-300 ${
                isVisible 
                  ? 'opacity-100 scale-100' 
                  : 'opacity-0 scale-95 pointer-events-none'
              }`}
              style={{ 
                display: isVisible ? 'block' : 'none'
              }}
            >
              <ProjectCard 
                project={project} 
                onClick={() => handleProjectClick(project)}
              />
            </div>
          );
        })}
      </div>

      {/* Project Modal */}
      <ProjectModal 
        project={selectedProject}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />

      {/* No results message */}
      {visibleProjects.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500 text-lg mb-4">No projects found in this category.</p>
          <button
            onClick={() => setActiveFilter('All')}
            className="text-primary hover:text-primary-hover font-medium"
          >
            View all projects
          </button>
        </div>
      )}
    </div>
  );
};

export default ProjectFilter;
