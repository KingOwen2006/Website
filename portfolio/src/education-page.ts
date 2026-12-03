import "./styles.css";
import { loadEducation } from "./education";
import { mountNavigation } from "./navigation";
import {enableEducationForVisit} from './preferences';

enableEducationForVisit();
mountNavigation("education");
void loadEducation();
